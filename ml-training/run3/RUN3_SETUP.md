# ProjectVarna Run 3 setup and handoff

The maintained model class is **`ProjectVarnNet`**, in `model/project_varn_net.py`.
Run 3 remains the main model. This guide covers source preparation and a future
Kaggle session; it does not retrain or deploy anything automatically.

## What the teammate receives

- `projectvarn-new.ipynb` and the five sibling packages: `model/`, `preprocessing/`,
  `training/`, `explainability/`, `export/`.
- This guide, `RESTORATION.json`, the three requirements files and `tests/`.
- Historical `figures/`, with their original bytes and provenance limits. They may
  retain old text embedded in the images; no historical result was regenerated.
- The separate `../run3-artifacts/best.pth` and its verification report when
  handing over the trained weights. It is not automatically loaded by the notebook.

The local `.gitignore` excludes checkpoint binaries and extracted copies. A normal
Git push therefore includes source/docs, not `best.pth`. Compressing a directory
does not apply Git ignore rules. The workspace contains two identical extracted
checkpoint folders; they are not additional trained models. This task does not
choose a publishing mechanism, create a ZIP, push a branch or merge a PR.

## 1. Attach the code and source datasets

Upload the contents of `run3/` as a Kaggle code dataset, keeping the package
directories beside the notebook. The historical discovery name is
`ProjectVarnaNet_RUN3`; this attachment identifier is independent of the renamed
Python class. A different slug is fine when `PATH_OVERRIDES` is set explicitly.

Attach authorized copies of HAM10000, ISIC2019 and PAD-UFES-20. Dataset images are
separate inputs and are not part of the source handoff.

| Setting in the parameter cell | Point it at |
|---|---|
| `PROJECT_ROOT` | Directory containing `model/`, `training/`, etc. |
| `HAM_DIR` | Directory with the HAM metadata CSV and image subdirectories |
| `ISIC_DIR` | Directory with `*GroundTruth*.csv`, images and, when available, the official `*Metadata*.csv` |
| `PAD_DIR` | Directory with PAD metadata CSV and image subdirectories |
| `DDI_DIR` | Optional authorized DDI image directory |
| `DDI_METADATA_CSV` | Optional explicit DDI CSV path, including a separate read-only attachment |

Use the actual paths shown in Kaggle's Input panel. Layouts may be nested under
`/kaggle/input/datasets/<owner>/<slug>/`; no owner's username is required by the
maintained code. For example, edit the existing `PATH_OVERRIDES` dictionary:

```python
PATH_OVERRIDES = {
    "PROJECT_ROOT": "/kaggle/input/datasets/YOUR_ACCOUNT/YOUR_CODE_DATASET",
    "HAM_DIR": "/kaggle/input/datasets/OWNER/HAM_DATASET",
    "ISIC_DIR": "/kaggle/input/datasets/OWNER/ISIC_DATASET",
    "PAD_DIR": "/kaggle/input/datasets/OWNER/PAD_DATASET",
    "DDI_DIR": None,
    "DDI_METADATA_CSV": None,
}
DOWNLOAD_DDI = False
```

Do not paste the placeholder paths unchanged. Leave individual overrides `None`
only when the historical automatic slug lookup finds the correct directory.
The standard CSVs are expected at the source directory root, except optional ISIC
identity metadata and DDI metadata, which are searched recursively.

## 2. Prepare dependencies before running the notebook

Use a GPU-enabled Kaggle session and keep its provided **PyTorch, torchvision
and CUDA** installation together. The notebook imports torch before timm. Do not
use the old notebook's mid-run `pip install --upgrade` or forced reinstalls;
those automatic installers have been removed.

In Kaggle Session options, enable an available GPU before the first cell. The
first cell stops if CUDA is unavailable; it does not fall back to laptop/CPU
training or suggest replacing Kaggle's PyTorch build. It reports the actual GPU,
compute capability, free/total VRAM and visible device count. This notebook uses
**`cuda:0` only**, even when Kaggle exposes a second GPU; GPU memory is not pooled.
The notebook's GPU metadata is a hint; verify the accelerator in the session UI.

The classifier batch remains **16**, with **4** gradient-accumulation steps
(nominal effective batch 64). It is not automatically increased based on VRAM.
If a later run needs a different batch, record that configuration explicitly;
changing microbatch/accumulation settings does not guarantee identical training.

All four loaders use the same configurable policy. The default is up to four
CPU workers, capped by available CPU cores, under the `fork` multiprocessing
start method. With `spawn` or `forkserver`, the notebook defaults to zero workers
because its dataset class lives in notebook memory rather than an importable
module. Set `NUM_WORKERS=0` for loader troubleshooting; supporting parallel spawned
workers would require moving the dataset class into a module first.

Pinned host memory is enabled for CUDA. Positive worker counts enable two
prefetched batches per worker and persistent worker processes. These affect CPU
RAM usage as well as throughput; reduce workers/prefetch if the session is
constrained. The settings follow the
[PyTorch DataLoader API](https://docs.pytorch.org/docs/2.15/data.html).
Each worker reseeds its augmentation pipeline from the PyTorch worker seed;
this avoids inheriting identical copies of
[Albumentations' private random generators](https://raw.githubusercontent.com/albumentations-team/albumentations/2.0.8/albumentations/core/composition.py)
after forking.

TF32 is enabled only on compute capability 8 or newer; AMP remains FP16.
The smoke-check timing synchronizes CUDA and releases temporary tensors/gradients
before training. Epoch logs record seconds, reserved VRAM and peak allocation.
Memory reporting uses the actual device, with no fixed-memory early-stop rule.
The epoch loop no longer flushes CUDA's allocator cache on every iteration;
see [PyTorch's cache semantics](https://docs.pytorch.org/docs/2.15/generated/torch.cuda.memory.empty_cache.html).
GPU throughput and optimal worker counts still need measurement in Kaggle.

The helper requirements declare bounded API families. In particular, the active
augmentations use Albumentations 2.x `size=`/`std_range=` APIs. These ranges are
not a recovered original Run 3 environment lock and have not been validated as
one complete Kaggle dependency solution locally.

Before the notebook, use a temporary setup cell to constrain already installed
versions and preview dependency resolution. Replace `code_root` with your actual
code attachment directory:

```python
from pathlib import Path
import importlib.metadata as metadata
import subprocess
import sys

code_root = Path("/kaggle/input/datasets/YOUR_ACCOUNT/YOUR_CODE_DATASET")
constraints = Path("/kaggle/working/kaggle-base-constraints.txt")
constraints.write_text("\n".join(sorted({
    f"{d.metadata['Name']}=={d.version}"
    for d in metadata.distributions() if d.metadata.get("Name")
})) + "\n")
command = [sys.executable, "-m", "pip", "install", "-c", str(constraints),
           "-r", str(code_root / "requirements-notebook.txt")]
subprocess.run(command + ["--dry-run"], check=True)
```

If resolution succeeds, run `subprocess.run(command, check=True)` and restart
the kernel before starting the notebook. If it fails, resolve the reported
package conflict explicitly; do not remove all constraints or upgrade the shared
scientific/CUDA stack to force the install. Installation is unnecessary if the
existing compatible helpers already import successfully.

The import-check cell stops with the failing module names. After successful
imports it saves:

- `/kaggle/working/varna/requirements-environment.txt`: exact installed names/versions.
- `/kaggle/working/varna/environment.json`: Python, PyTorch, CUDA and GPU details.

Save these with any future run. Installed-version capture records that session;
it does not solve dependencies or recover the missing original environment.
See the [pip freeze documentation](https://pip.pypa.io/en/stable/cli/pip_freeze/)
for the distinction between an installed-package snapshot and a lockfile.

## 3. Optional DDI access

Prefer authorized attached images/metadata by setting the DDI overrides. The
notebook can train without DDI; absent DDI inputs skip its diagnostics/evaluation.
DDI is never added to the multiclass training pool.

If using the historical Redivis downloader, prepare `requirements-ddi.txt` against
the same environment constraints, enable `DOWNLOAD_DDI`, and configure an
authorized Kaggle Secret named `REDIVIS_API_TOKEN`. Select a writable `DDI_DIR`
under `/kaggle/working/`. The notebook loads the secret only when downloading
and never prints its value. DDI metadata may be supplied separately using
`DDI_METADATA_CSV`; the notebook does not copy into a read-only attachment.

## 4. Run order, identity metadata and historical weights

Run from a fresh kernel in order: configuration → imports → optional DDI access
→ dataset loading → splits → loaders → model → training → optional reporting.
Actual training begins under the **Training loop** heading. The first batch
preview is after loader creation; the descriptive DDI sweep follows DDI inference.

The builders now retain source image/lesion/patient IDs. ISIC identity metadata
is joined by image ID and rejects ambiguous repeated metadata rows. Within each source, patient/lesion/image links form connected split groups,
including rows with partial patient metadata. Raw identity fields remain
unchanged; image-only components remain explicitly limited. Empty IDs are not treated as shared patients/lesions. The splitter
checks that its known groups are disjoint; it does not detect all cross-source
duplicates or establish complete patient independence.

**Corrected split preparation is for a future run.** It can produce a different
split from the unknown historical Run 3 split. Do not use a newly generated test
split to claim an unbiased evaluation of the existing weights: it could include
images those weights trained on. Recover the original frozen split before
reproducing the original held-out metrics.

The supplied checkpoint is a model/optimizer/history dictionary. Load only the
owner-supplied checkpoint; the notebook uses an explicit `weights_only=False`
for its NumPy-containing metadata. The class was renamed without changing the
model's parameter names or tensor layout. Static integrity/shape checks pass,
but a strict PyTorch load and prediction check still require a compatible runtime.
The [PyTorch serialization notes](https://docs.pytorch.org/docs/2.15/notes/serialization.html)
explain checkpoint load policies.

## 5. Preprocessing and mobile boundary

Classifier inputs remain **RGB → augmentation/resize → ImageNet normalization**.
CLAHE, hair-removal and segmentation functions are retained as Python research
utilities. They are not called by the training image loader. Python OpenCV and
NumPy cannot be imported as JavaScript dependencies into React Native; a mobile
equivalent would need its own implementation and parity verification. This does
not mean these algorithms are fundamentally impossible on a mobile device.

The existing mobile model, label order, normalization and threshold **0.575**
remain unchanged. The notebook's historical **0.2550** and its validation threshold
analysis are separate research settings. No new gatekeeper is enabled.

## 6. Optional exports and remaining checks

Exports are not needed to hand over or retain `best.pth`. The separate
`requirements-export.txt` lists optional converter API families; resolve these
against a compatible environment before the export stage and save its exact
versions separately. No unpinned converter installation runs inside the notebook.
Export dependencies and numerical parity have not been verified locally.

The existing reporting/export issues remain separate follow-up work: Grad-CAM
currently targets a fixed class, and the export manifest still uses historical
research threshold metadata. Do not promote a regenerated export to the app as
part of this naming/setup cleanup.

Focused local checks use small CSV fixtures and Python syntax/import-contract
inspection. They do not establish full Kaggle GPU execution, checkpoint loading,
reproduced accuracy or a verified conversion.

To run the 33 focused checks from the `run3/` directory, with NumPy and Pandas
available:

```sh
python -m unittest discover -s tests -v
```

These checks do not need PyTorch, a GPU, source images or authenticated services.
The runtime-policy checks use test doubles; they are not a CUDA benchmark.
