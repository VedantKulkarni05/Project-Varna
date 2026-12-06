# Original Run 3 artifacts

The owner supplied the Run 3 checkpoint on December 4, 2026 as an extracted `best/` directory. Its payloads have been repackaged into **`best.pth`** in this folder, leaving both extracted copies unchanged. The reconstructed ZIP container has a new checksum; the original `.pth` container bytes were not supplied.

[Verification details](checkpoint-verification.json) record SHA-256, metadata, tensor/storage checks and limitations. All 910 supplied files match the repackaged members byte for byte. The 904 tensor storage files have consistent lengths; model-weight storage is finite, and selected backbone, neck, attention and eight-class head shapes match the restored architecture. The saved epoch field is `28`; its indexing convention is not inferred.

Strict PyTorch model loading and forward inference are **not yet verified**, because PyTorch is unavailable in the local environment. The maintained class is `ProjectVarnNet` in `run3/model/project_varn_net.py`; its architecture and parameter names are preserved through the rename. Static checks do not authenticate the exact historical Kaggle environment or establish prediction parity with the bundled mobile model. The checkpoint also contains NumPy scalar metadata, which needs a compatible loader environment/policy. See the [setup guide](../run3/RUN3_SETUP.md).

When available, also preserve its matching training configuration, logs, predictions, label order and evaluation reports. A checkpoint supplies trained weights; reproducing the original training session also requires matching data, dependencies and any saved optimizer/scheduler/random state.

The existing `ml-training/best/` directory is byte-identical to the newly supplied `best/` directory and remains preserved unchanged. The owner identifies the supplied checkpoint as Run 3; exact source/environment compatibility remains subject to a strict load and inference check.

The historical notebook writes checkpoints under `/kaggle/working/varna/checkpoints/`; this local folder is an artifact-storage location and is not automatically loaded by that notebook. Repackaging did not retrain, convert or deploy the model. Checkpoint binaries/extracted payloads are Git-ignored; this README and the verification report remain visible to Git.
