# Project Varna — Run 3

**Run 3 is the main lesion-model training source.** The newer experimental pipeline, results, exports and Kaggle upload packages have been removed from this workspace at the owner's request on December 4, 2026.

- [Run 3 notebook](run3/projectvarn-new.ipynb) — maintained Kaggle GPU notebook for `ProjectVarnNet`, the `ProjectVarna` lesion model.
- [Setup and team handoff](run3/RUN3_SETUP.md) — configurable Kaggle paths, dependency preparation, optional DDI inputs and exact version capture.
- [Run 3 source and provenance](run3/RESTORATION.json) — original Git snapshot, subsequent maintenance changes and current file hashes. Six historical figures remain unchanged.
- [Run 3 checkpoint](run3-artifacts/README.md) — owner-supplied extracted checkpoint repackaged as `best.pth`, with static verification and loading limitations recorded.
- [Future model improvements](future-work/MODEL_IMPROVEMENTS.md) and [Gatekeeper/custom-dataset plans](gatekeeper-docs/README.md) — retained planning material absent from the Run 3 snapshot; deferred work.

The package layout is inside `run3/`: `model/`, `preprocessing/`, `training/`, `explainability/`, `export/` and `figures/`. Keep these and the setup/requirements files alongside the notebook when preparing a Kaggle code dataset. Its historical attachment lookup still accepts `ProjectVarnaNet_RUN3`; set `PATH_OVERRIDES` for different slugs or nested paths.

The initial restoration came from Git snapshot `84b66ba32e8f9a3048f3ad62da88a84d06a16710` (October 30, 2026). Owner-authorized maintenance subsequently renamed the class/module to `ProjectVarnNet` / `model/project_varn_net.py`, retained dataset identities, fixed notebook execution ordering and documented setup. Current source therefore differs from the historical snapshot. Model attributes, tensor keys, trained checkpoint bytes, architecture, losses and input transforms are preserved. Original restore hashes and current hashes are recorded separately.

The classifier image loader still uses RGB and augmentation/resize with ImageNet normalization. CLAHE, hair-removal and segmentation utilities remain available in Python but are not applied to classifier inputs. A mobile implementation/parity change is a separate task.

Kaggle runtime maintenance replaces laptop-specific labels and fixed VRAM assumptions with actual GPU detection/reporting. Train/validation/test/DDI loaders share the configured worker, prefetch and pinned-memory settings, with a safe main-process fallback for notebook-incompatible multiprocessing start methods. The batch/accumulation recipe remains 16 × 4. Epoch timing/peak memory are recorded; the old fixed-memory stopping rule and per-epoch allocator-cache flush are removed. Inactive personal-PC debugging and stale framework/class-count text are cleared from the maintained notebook.

This restores a recoverable Run 3 source snapshot, not a verified reconstruction of the exact Kaggle training environment. The notebook has no saved execution outputs and its dependencies have not been recreated. The owner subsequently supplied the Run 3 checkpoint as an extracted directory; integrity, finite model storage and selected architecture shapes pass static checks. Strict model loading and prediction parity remain unverified. The existing extracted checkpoint directory `best/` is byte-identical to the supplied copy and remains preserved unchanged. Historical figures are retained as historical outputs; their generating checkpoint has not been independently verified.

The new metadata-based split is for a future run and does not recover the split used to train the historical checkpoint. Cross-source duplicates and incomplete patient identities remain limitations. Local verification covers 33 CSV/ordering and runtime-policy checks, mutation checks, Python syntax, model-code equivalence apart from naming and unchanged artifact hashes. Runtime tests use GPU/loader test doubles; they do not establish Kaggle throughput. No Kaggle training or inference has been run during maintenance.

The bundled mobile model and manifest are unchanged. The app threshold remains **`0.575`**; the historical notebook's `0.2550` is a separate research setting. Any future replacement needs a comparable evaluation against Run 3 and an explicit integration decision. Restoration does not retrain, export or deploy a model.
