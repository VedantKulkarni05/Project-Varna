"""Small CSV/ordering regressions; no Kaggle access, image dataset or GPU required.

Execute the notebook's actual builder functions with lightweight dependencies,
rather than keep a second copy of data preparation in the tests.
"""
import ast
from contextlib import redirect_stdout
import importlib.util
import io
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

import numpy as np
import pandas as pd

RUN = Path(__file__).resolve().parents[1]
NOTEBOOK = json.loads((RUN / 'projectvarn-new.ipynb').read_text())
SOURCES = [''.join(c.get('source', [])) for c in NOTEBOOK['cells'] if c['cell_type'] == 'code']


def source_containing(text):
    return next(s for s in SOURCES if text in s)


def load_file(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


TAXONOMY = load_file('run3_taxonomy', RUN / 'model/class_taxonomy.py')
SPLIT = load_file('run3_split', RUN / 'training/split.py')


def builders():
    namespace = {'pd': pd, 'np': np, 'Path': Path}
    namespace.update({name: getattr(TAXONOMY, name) for name in
                      ('HAM10000_MAP', 'ISIC2019_MAP', 'PAD_UFES_MAP', 'CLASS_NAMES', 'NUM_CLASSES')})
    tree = ast.parse(source_containing('def build_ham10000_df'))
    definitions = ast.Module(body=[n for n in tree.body if isinstance(n, ast.FunctionDef)], type_ignores=[])
    exec(compile(definitions, '<notebook dataset builders>', 'exec'), namespace)
    return namespace


class PreparationTests(unittest.TestCase):
    def setUp(self):
        self.temporary = TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.directory = Path(self.temporary.name)
        self.functions = builders()
        self.capture = redirect_stdout(io.StringIO())
        self.capture.__enter__()
        self.addCleanup(self.capture.__exit__, None, None, None)

    def image(self, name):
        # Builders resolve paths without decoding; the tests do not claim image validation.
        path = self.directory / 'images' / name
        path.parent.mkdir(exist_ok=True)
        path.touch()

    def ham(self):
        rows = [dict(image_id='image_a', lesion_id='0007', dx='nv'),
                dict(image_id='image_b', lesion_id='0007', dx='nv')]
        pd.DataFrame(rows).to_csv(self.directory / 'HAM10000_metadata.csv', index=False)
        for r in rows:
            self.image(r['image_id'] + '.jpg')
        return self.functions['build_ham10000_df'](self.directory)

    def isic(self, metadata=True):
        rows = [dict(image='ISIC_000001', MEL=1, BCC=0),
                dict(image='ISIC_000002', MEL=1, BCC=0)]
        pd.DataFrame(rows).to_csv(self.directory / 'ISIC_2019_Training_GroundTruth.csv', index=False)
        for r in rows:
            self.image(r['image'] + '.jpg')
        if metadata:
            pd.DataFrame([dict(image=r['image'], lesion_id='0008') for r in rows]).to_csv(
                self.directory / 'ISIC_2019_Training_Metadata.csv', index=False)
        return self.functions['build_isic2019_df'](self.directory)

    def test_ham_retains_leading_zero_lesion_identity_and_cosplits(self):
        frame = self.ham()
        self.assertEqual(frame.lesion_id.tolist(), ['0007', '0007'])
        self.assertEqual(frame.image_id.tolist(), ['image_a', 'image_b'])
        grouped = SPLIT.prepare_group_identifiers(frame)
        self.assertEqual(grouped.group_id.nunique(), 1)
        self.assertEqual(set(grouped.group_source), {'lesion_id'})

    def test_pad_retains_patient_identity_across_distinct_lesions(self):
        pd.DataFrame([dict(img_id='a.png', diagnostic='NEV', patient_id='0009', lesion_id='L1'),
                      dict(img_id='b.png', diagnostic='BCC', patient_id='0009', lesion_id='L2')]).to_csv(
                          self.directory / 'metadata.csv', index=False)
        self.image('a.png'); self.image('b.png')
        frame = self.functions['build_pad_ufes_df'](self.directory)
        self.assertEqual(frame.patient_id.tolist(), ['0009', '0009'])
        grouped = SPLIT.prepare_group_identifiers(frame)
        self.assertEqual(grouped.group_id.nunique(), 1)
        self.assertEqual(set(grouped.group_source), {'patient_id'})
        self.assertEqual(frame.class_idx.tolist(), [4, 1])

    def test_isic_joins_separate_identity_metadata(self):
        grouped = SPLIT.prepare_group_identifiers(self.isic())
        self.assertEqual(grouped.group_id.nunique(), 1)
        self.assertEqual(set(grouped.group_source), {'lesion_id'})
        self.assertEqual(grouped.lesion_id.tolist(), ['0008', '0008'])

    def test_isic_without_metadata_falls_back_to_actual_image_ids(self):
        grouped = SPLIT.prepare_group_identifiers(self.isic(metadata=False))
        self.assertEqual(grouped.group_id.nunique(), 2)
        self.assertEqual(set(grouped.group_source), {'image_id'})
        self.assertTrue(grouped.patient_id.isna().all())

    def test_ambiguous_isic_identity_metadata_is_rejected(self):
        self.isic()
        p = self.directory / 'ISIC_2019_Training_Metadata.csv'
        pd.DataFrame([dict(image='ISIC_000001', lesion_id='L1'),
                      dict(image='ISIC_000001', lesion_id='L2')]).to_csv(p, index=False)
        with self.assertRaisesRegex(ValueError, 'repeated image'):
            self.functions['build_isic2019_df'](self.directory)

    def test_missing_isic_image_join_key_is_rejected(self):
        self.isic()
        pd.DataFrame([dict(lesion_id='L1')]).to_csv(
            self.directory / 'ISIC_2019_Training_Metadata.csv', index=False)
        with self.assertRaisesRegex(ValueError, 'image column'):
            self.functions['build_isic2019_df'](self.directory)

    def test_separate_ddi_metadata_needs_no_copy_into_image_directory(self):
        self.image('ddi.png')
        separate = self.directory / 'separate.csv'
        pd.DataFrame([dict(DDI_file='ddi.png', malignant=True, skin_tone=56)]).to_csv(separate, index=False)
        frame = self.functions['build_ddi_df'](self.directory / 'images', metadata_path=separate)
        self.assertEqual(frame.ddi_binary.tolist(), [1])
        self.assertEqual(frame.class_idx.tolist(), [-1])
        self.assertEqual(frame.skin_tone.tolist(), [4])
        self.assertFalse((self.directory / 'images/ddi_metadata.csv').exists())

    def test_blank_identifiers_do_not_merge_unrelated_images(self):
        frame = pd.DataFrame([
            dict(dataset='HAM10000', lesion_id=' ', patient_id=None, image_id='A'),
            dict(dataset='HAM10000', lesion_id='', patient_id=None, image_id='B'),
            dict(dataset='PAD_UFES_20', lesion_id=None, patient_id=' ', image_id='C'),
        ])
        grouped = SPLIT.prepare_group_identifiers(frame)
        self.assertEqual(grouped.group_id.nunique(), 3)
        self.assertEqual(set(grouped.group_source), {'image_id'})

    def test_completely_missing_identity_remains_visible_to_guard(self):
        grouped = SPLIT.prepare_group_identifiers(pd.DataFrame([
            dict(dataset='ISIC2019', patient_id=None, lesion_id=None, image_id=' ')]))
        self.assertEqual(grouped.group_source.tolist(), ['row_index'])

    def test_isic_patient_takes_precedence_over_distinct_lesions(self):
        grouped = SPLIT.prepare_group_identifiers(pd.DataFrame([
            dict(dataset='ISIC2019', patient_id='P1', lesion_id='L1', image_id='I1'),
            dict(dataset='ISIC2019', patient_id='P1', lesion_id='L2', image_id='I2')]))
        self.assertEqual(grouped.group_id.nunique(), 1)
        self.assertEqual(set(grouped.group_source), {'patient_id'})

    def test_partial_patient_coverage_keeps_shared_lesion_together(self):
        frame = pd.DataFrame([
            dict(dataset='ISIC2019', patient_id='P1', lesion_id='L1', image_id='I1'),
            dict(dataset='ISIC2019', patient_id=None, lesion_id='L1', image_id='I2'),
            dict(dataset='ISIC2019', patient_id='P1', lesion_id='L2', image_id='I3'),
            dict(dataset='ISIC2019', patient_id=None, lesion_id='L2', image_id='I4')])
        grouped = SPLIT.prepare_group_identifiers(frame)
        self.assertEqual(grouped.group_id.nunique(), 1)
        self.assertTrue(pd.isna(grouped.loc[1, 'patient_id']))

    def test_shared_image_connects_conflicting_lesion_identifiers_conservatively(self):
        grouped = SPLIT.prepare_group_identifiers(pd.DataFrame([
            dict(dataset='ISIC2019', patient_id=None, lesion_id='L1', image_id='I1'),
            dict(dataset='ISIC2019', patient_id=None, lesion_id='L2', image_id='I1')]))
        self.assertEqual(grouped.group_id.nunique(), 1)

    def test_metadata_groups_are_stable_when_rows_are_reordered(self):
        frame = pd.DataFrame([
            dict(dataset='ISIC2019', patient_id='P1', lesion_id='L1', image_id='I1'),
            dict(dataset='ISIC2019', patient_id=None, lesion_id='L1', image_id='I2'),
            dict(dataset='PAD_UFES_20', patient_id='P1', lesion_id='L1', image_id='I3')])
        forward = SPLIT.prepare_group_identifiers(frame).set_index('image_id').group_id.to_dict()
        reversed_rows = SPLIT.prepare_group_identifiers(frame.iloc[::-1]).set_index('image_id').group_id.to_dict()
        self.assertEqual(forward, reversed_rows)
        self.assertNotEqual(forward['I1'], forward['I3'])

    def test_distinct_identity_types_do_not_collide(self):
        grouped = SPLIT.prepare_group_identifiers(pd.DataFrame([
            dict(dataset='ISIC2019', patient_id='same', lesion_id=None, image_id='I1'),
            dict(dataset='ISIC2019', patient_id=None, lesion_id='same', image_id='I2'),
            dict(dataset='ISIC2019', patient_id=None, lesion_id=None, image_id='same')]))
        self.assertEqual(grouped.group_id.nunique(), 3)

    def test_repeated_lesions_are_not_shared_between_splits(self):
        frame = pd.DataFrame([dict(dataset='HAM10000', lesion_id=f'L{c}_{g}',
                                   image_id=f'I{c}_{g}_{v}', class_idx=c)
                              for c in range(8) for g in range(12) for v in range(2)])
        grouped = SPLIT.prepare_group_identifiers(frame)
        parts = SPLIT.stratified_group_split(grouped, verbose=False)
        self.assertEqual(sum(map(len, parts)), len(frame))
        for i, left in enumerate(parts):
            for right in parts[i + 1:]:
                self.assertFalse(set(left.lesion_id) & set(right.lesion_id))

    def test_split_and_dataset_cell_runs_before_any_loader_exists(self):
        rows = [dict(image_path=f'/not-decoded/{c}_{g}.jpg', class_idx=c, skin_tone=2,
                     dataset='HAM10000', image_id=f'I{c}_{g}', lesion_id=f'L{c}_{g}', patient_id=None)
                for c in range(8) for g in range(12)]
        pd.DataFrame(rows).to_csv(self.directory / 'master_dataset.csv', index=False)
        tree = ast.parse(source_containing('class SkinLesionDataset'))
        tree.body = [n for n in tree.body if not isinstance(n, (ast.Import, ast.ImportFrom))]
        namespace = {
            'pd': pd, 'DATASETS_DIR': self.directory, 'Dataset': object,
            'impute_dataframe_skin_tones': lambda frame, **kwargs: frame,
            'prepare_group_identifiers': SPLIT.prepare_group_identifiers,
            'stratified_group_split': SPLIT.stratified_group_split,
            'VAL_SPLIT': .15, 'TEST_SPLIT': .15, 'RANDOM_SEED': 42,
            'INPUT_SIZE': 224, 'NUM_CLASSES': 8, 'CLASS_NAMES': TAXONOMY.CLASS_NAMES,
            'get_train_transforms': lambda size: None, 'get_val_transforms': lambda size: None,
        }
        exec(compile(tree, '<notebook split and dataset cell>', 'exec'), namespace)
        self.assertIn('train_dataset', namespace)
        self.assertNotIn('train_loader', namespace)
        self.assertTrue((self.directory / 'split_test.csv').exists())

    def test_optional_ddi_cells_run_with_no_images_or_predictions(self):
        namespace = {'DDI_DIR': self.directory / 'not-attached', 'DDI_METADATA_CSV': None,
                     'ddi_df': None, 'np': np}
        for fragment in ('DDI image files:', 'skipping DDI label diagnostics',
                         'ddi_true = ddi_df', 'print(ddi_df["skin_tone"]',
                         'Descriptive sweep only'):
            exec(source_containing(fragment), namespace)
        self.assertNotIn('ddi_preds', namespace)

    def test_ddi_predictions_exist_before_descriptive_sweep(self):
        generation = next(i for i,s in enumerate(SOURCES) if 'ddi_preds = []' in s)
        sweep = next(i for i,s in enumerate(SOURCES) if 'DDI THRESHOLD + FAIRNESS SWEEP' in s)
        self.assertLess(generation, sweep)

    def test_explicit_dataset_paths_override_slug_discovery(self):
        tree = ast.parse(source_containing('def configured_dataset'))
        functions = [n for n in tree.body if isinstance(n, ast.FunctionDef)]
        namespace = {'Path': Path, 'PATH_OVERRIDES': {'PROJECT_ROOT': str(self.directory)},
                     'KAGGLE_INPUT': self.directory}
        exec(compile(ast.Module(body=functions, type_ignores=[]), '<dataset path selection>', 'exec'), namespace)
        self.assertEqual(namespace['configured_dataset']('PROJECT_ROOT', 'nonmatching-slug'), self.directory)
        nested = self.directory / 'datasets/account/projectvarnanet-run3'
        nested.mkdir(parents=True)
        self.assertEqual(namespace['configured_dataset']('OTHER', 'ProjectVarnaNet_RUN3'), nested)

    def test_notebook_parses_without_shell_installers(self):
        for source in SOURCES:
            ast.parse(source)
            self.assertNotIn('!pip install', source)
            self.assertNotIn('"-q",\n        "onnx2tf"', source)


if __name__ == '__main__':
    unittest.main()
