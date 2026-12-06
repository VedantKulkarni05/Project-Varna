"""Exercise notebook runtime policy with test doubles, without CUDA or PyTorch."""
import ast
from contextlib import redirect_stdout
import io
import json
from pathlib import Path
from types import SimpleNamespace
import unittest


RUN = Path(__file__).resolve().parents[1]
NOTEBOOK = json.loads((RUN / 'projectvarn-new.ipynb').read_text())
CODE = [''.join(c.get('source', [])) for c in NOTEBOOK['cells'] if c['cell_type'] == 'code']


def source_containing(marker):
    return next(s for s in CODE if marker in s)


def without_imports(source):
    tree = ast.parse(source)
    tree.body = [n for n in tree.body if not isinstance(n, (ast.Import, ast.ImportFrom))]
    return compile(tree, '<notebook runtime policy>', 'exec')


def fake_torch(available=True, major=7, total_gb=16, free_gb=12):
    return SimpleNamespace(
        cuda=SimpleNamespace(
            is_available=lambda: available,
            get_device_name=lambda index: 'Fixture GPU',
            get_device_properties=lambda index: SimpleNamespace(
                total_memory=int(total_gb * 1e9), major=major, minor=5),
            mem_get_info=lambda device: (int(free_gb * 1e9), int(total_gb * 1e9)),
            device_count=lambda: 2,
        ),
        backends=SimpleNamespace(
            cuda=SimpleNamespace(matmul=SimpleNamespace(allow_tf32=None)),
            cudnn=SimpleNamespace(allow_tf32=None, benchmark=None),
        ),
        version=SimpleNamespace(cuda='fixture'), __version__='fixture',
    )


class KaggleRuntimeTests(unittest.TestCase):
    def preflight(self, torch):
        namespace = {'torch': torch}
        output = io.StringIO()
        with redirect_stdout(output):
            exec(without_imports(source_containing('# Kaggle GPU preflight')), namespace)
        return namespace, output.getvalue()

    def test_no_cuda_stops_before_training_or_package_reinstallation(self):
        with self.assertRaisesRegex(RuntimeError, 'Kaggle GPU training'):
            self.preflight(fake_torch(available=False))

    def test_gpu_details_use_actual_reported_memory(self):
        namespace, output = self.preflight(fake_torch(total_gb=24, free_gb=19))
        self.assertEqual(namespace['GPU_TOTAL_GB'], 24)
        self.assertIn('24.00 GB total; 19.00 GB currently free', output)
        self.assertIn('this notebook uses cuda:0', output)

    def test_tf32_stays_disabled_on_older_compute_capability(self):
        torch = fake_torch(major=7)
        namespace, _ = self.preflight(torch)
        self.assertFalse(namespace['TF32_ENABLED'])
        self.assertFalse(torch.backends.cuda.matmul.allow_tf32)

    def test_tf32_is_enabled_on_supported_compute_capability(self):
        torch = fake_torch(major=8)
        namespace, _ = self.preflight(torch)
        self.assertTrue(namespace['TF32_ENABLED'])
        self.assertTrue(torch.backends.cudnn.allow_tf32)

    def loader(self, workers, sampler=None, drop_last=False):
        tree = ast.parse(source_containing('def make_data_loader'))
        definitions = [n for n in tree.body if isinstance(n, ast.FunctionDef)]
        namespace = {
            'DataLoader': lambda dataset, **options: (dataset, options),
            'BATCH_SIZE': 16, 'NUM_WORKERS': workers, 'PIN_MEMORY': True,
            'PERSISTENT_WORKERS': True, 'PREFETCH_FACTOR': 2,
        }
        exec(compile(ast.Module(body=definitions, type_ignores=[]), '<loader policy>', 'exec'), namespace)
        return namespace['make_data_loader']('fixture', sampler=sampler, drop_last=drop_last)[1]

    def test_parallel_loader_keeps_configured_worker_and_transfer_options(self):
        options = self.loader(workers=3)
        self.assertEqual(options['num_workers'], 3)
        self.assertTrue(options['pin_memory'])
        self.assertTrue(options['persistent_workers'])
        self.assertEqual(options['prefetch_factor'], 2)
        self.assertTrue(callable(options['worker_init_fn']))

    def test_zero_worker_loader_omits_multiprocessing_only_options(self):
        options = self.loader(workers=0)
        self.assertEqual(options['num_workers'], 0)
        self.assertNotIn('prefetch_factor', options)
        self.assertNotIn('persistent_workers', options)
        self.assertNotIn('worker_init_fn', options)

    def test_worker_reseeds_private_augmentation_generators_independently(self):
        initializer = next(n for n in ast.parse(source_containing('def seed_loader_worker')).body
                           if isinstance(n, ast.FunctionDef) and n.name == 'seed_loader_worker')
        seeds = []
        worker = SimpleNamespace(seed=2 ** 32 + 17, dataset=SimpleNamespace(
            transform=SimpleNamespace(set_random_seed=seeds.append)))
        namespace = {'torch': SimpleNamespace(utils=SimpleNamespace(data=SimpleNamespace(
            get_worker_info=lambda: worker)))}
        exec(compile(ast.Module(body=[initializer], type_ignores=[]), '<worker seed>', 'exec'), namespace)
        namespace['seed_loader_worker'](0)
        worker.seed += 1
        namespace['seed_loader_worker'](1)
        self.assertEqual(seeds, [17, 18])

    def test_worker_initializer_allows_datasets_without_random_transforms(self):
        initializer = next(n for n in ast.parse(source_containing('def seed_loader_worker')).body
                           if isinstance(n, ast.FunctionDef) and n.name == 'seed_loader_worker')
        for worker in [None, SimpleNamespace(seed=7, dataset=SimpleNamespace(transform=None))]:
            namespace = {'torch': SimpleNamespace(utils=SimpleNamespace(data=SimpleNamespace(
                get_worker_info=lambda: worker)))}
            exec(compile(ast.Module(body=[initializer], type_ignores=[]), '<worker seed>', 'exec'), namespace)
            namespace['seed_loader_worker'](0)

    def test_train_sampler_and_batch_policy_are_preserved(self):
        sampler = object()
        options = self.loader(workers=2, sampler=sampler, drop_last=True)
        self.assertIs(options['sampler'], sampler)
        self.assertNotIn('shuffle', options)
        self.assertTrue(options['drop_last'])
        self.assertEqual(options['batch_size'], 16)
        evaluation = self.loader(workers=2)
        self.assertFalse(evaluation['shuffle'])
        self.assertFalse(evaluation['drop_last'])

    def test_notebook_worker_policy_handles_start_methods_and_cpu_limits(self):
        tree = ast.parse(source_containing('# ALL TRAINING PARAMETERS'))
        selected = [n for n in tree.body if isinstance(n, ast.Assign)
                    and any(isinstance(t, ast.Name) and t.id in ('LOADER_START_METHOD', 'NUM_WORKERS')
                            for t in n.targets)]
        compiled = compile(ast.Module(body=selected, type_ignores=[]), '<worker defaults>', 'exec')
        for method, cpus, expected in [('fork', 2, 2), ('fork', 16, 4),
                                       ('fork', None, 1), ('spawn', 16, 0), ('forkserver', 16, 0)]:
            with self.subTest(method=method, cpus=cpus):
                namespace = {'os': SimpleNamespace(cpu_count=lambda: cpus),
                             'mp': SimpleNamespace(get_context=lambda: SimpleNamespace(get_start_method=lambda: method))}
                exec(compiled, namespace)
                self.assertEqual(namespace['NUM_WORKERS'], expected)

    def test_all_four_loaders_use_the_shared_configuration(self):
        assignments = {}
        for source in CODE:
            for node in ast.walk(ast.parse(source)):
                if isinstance(node, ast.Assign) and isinstance(node.value, ast.Call):
                    for name in node.targets:
                        if isinstance(name, ast.Name) and name.id in ('train_loader', 'val_loader', 'test_loader', 'ddi_loader'):
                            assignments[name.id] = ast.unparse(node.value.func)
        self.assertEqual(assignments, {key: 'make_data_loader' for key in
                                      ('train_loader', 'val_loader', 'test_loader', 'ddi_loader')})

    def test_training_has_no_fixed_memory_break_or_epoch_cache_flush(self):
        source = source_containing('Starting training —')
        tree = ast.parse(source)
        calls = [ast.unparse(n.func) for n in ast.walk(tree) if isinstance(n, ast.Call)]
        self.assertNotIn('torch.cuda.empty_cache', calls)
        self.assertNotIn('gc.collect', calls)
        self.assertNotIn('14.5', source)
        self.assertIn('torch.cuda.max_memory_allocated', calls)
        self.assertIn('seconds', source)

    def test_current_notebook_has_no_laptop_or_wrong_framework_labels(self):
        combined = '\n'.join(''.join(c.get('source', [])) for c in NOTEBOOK['cells'])
        for stale in ('RTX 3050', 'Ampere = 8.6', 'Flutter', 'const double', '9-class', 'C:\\Users\\'):
            self.assertNotIn(stale, combined)
        self.assertTrue(NOTEBOOK['metadata']['kaggle']['isGpuEnabled'])
        self.assertNotIn('version', NOTEBOOK['metadata']['language_info'])
        for cell in NOTEBOOK['cells']:
            self.assertNotIn('execution', cell.get('metadata', {}))
            if cell['cell_type'] == 'code':
                self.assertIsNone(cell['execution_count'])
                self.assertEqual(cell['outputs'], [])


if __name__ == '__main__':
    unittest.main()
