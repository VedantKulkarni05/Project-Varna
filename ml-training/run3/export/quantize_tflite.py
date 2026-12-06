"""
quantize_tflite.py — TFLite Conversion, Real-Data INT8 Calibration & Manifest Generation
========================================================================================
Supports:
  1. Full Float32 TFLite export
  2. Float16 TFLite export (50% size reduction with zero accuracy drop)
  3. Real-Data Calibrated INT8 TFLite export (using real clinical images instead of random noise)
  4. SHA-256 hash calculation and production model_manifest.json generation for React Native
"""

from __future__ import annotations

import hashlib
import json
import time
from pathlib import Path
from typing import Optional, Sequence, Union, Generator, List

import numpy as np


def compute_sha256(file_path: Union[str, Path]) -> str:
    """Computes SHA-256 hash of a file for integrity verification in the mobile app."""
    sha256 = hashlib.sha256()
    with open(file_path, "rb") as f:
        while chunk := f.read(8192):
            sha256.update(chunk)
    return sha256.hexdigest()


def create_real_representative_dataset(
    calibration_images: Sequence[Union[str, Path, np.ndarray]],
    input_shape: tuple = (1, 224, 224, 3),  # NHWC layout for TFLite
    max_samples: int = 150,
) -> Generator[List[np.ndarray], None, None]:
    """
    Yields real, ImageNet-normalized images for INT8 quantization calibration.
    Accepts list of image file paths or pre-loaded numpy arrays.
    """
    import cv2

    mean = np.array([0.485, 0.456, 0.406], dtype=np.float32)
    std = np.array([0.229, 0.224, 0.225], dtype=np.float32)

    count = 0
    for item in calibration_images:
        if count >= max_samples:
            break

        if isinstance(item, (str, Path)):
            path_str = str(item)
            img = cv2.imread(path_str)
            if img is None:
                continue
            img = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
            img = cv2.resize(img, (input_shape[2], input_shape[1]))
        elif isinstance(item, np.ndarray):
            img = item
            if img.shape[:2] != (input_shape[1], input_shape[2]):
                img = cv2.resize(img, (input_shape[2], input_shape[1]))
        else:
            continue

        # Normalize to [0, 1] then ImageNet mean/std
        norm = (img.astype(np.float32) / 255.0 - mean) / std
        # Ensure NHWC: [1, H, W, C]
        if norm.ndim == 3:
            norm = np.expand_dims(norm, axis=0)

        yield [norm.astype(np.float32)]
        count += 1

    if count == 0:
        print("[Quantize] WARNING: No valid calibration images loaded. Falling back to synthetic distribution.")
        rng = np.random.default_rng(42)
        for _ in range(50):
            yield [rng.normal(0.0, 1.0, size=input_shape).astype(np.float32)]


def convert_saved_model_to_tflite(
    saved_model_dir: Union[str, Path],
    output_path: Union[str, Path],
    precision: str = "float32",  # 'float32', 'float16', or 'int8'
    calibration_images: Optional[Sequence[Union[str, Path, np.ndarray]]] = None,
    input_shape: tuple = (1, 224, 224, 3),
) -> Path:
    """
    Converts a TensorFlow SavedModel to TFLite with specified precision.
    """
    import tensorflow as tf

    output_path = Path(output_path)
    output_path.parent.mkdir(parents=True, exist_ok=True)

    print(f"[TFLite Export] Converting {precision.upper()} from {saved_model_dir}...")
    converter = tf.lite.TFLiteConverter.from_saved_model(str(saved_model_dir))

    if precision.lower() == "float16":
        converter.optimizations = [tf.lite.Optimize.DEFAULT]
        converter.target_spec.supported_types = [tf.float16]

    elif precision.lower() == "int8":
        converter.optimizations = [tf.lite.Optimize.DEFAULT]
        converter.target_spec.supported_ops = [tf.lite.OpsSet.TFLITE_BUILTINS_INT8]
        converter.inference_input_type = tf.float32
        converter.inference_output_type = tf.float32

        if calibration_images is not None and len(calibration_images) > 0:
            converter.representative_dataset = lambda: create_real_representative_dataset(
                calibration_images, input_shape=input_shape
            )
        else:
            print("[TFLite Export] ⚠ Warning: No calibration images supplied for INT8!")

    tflite_model = converter.convert()
    output_path.write_bytes(tflite_model)
    size_mb = len(tflite_model) / 1e6
    print(f"[TFLite Export] ✓ {precision.upper()} written → {output_path} ({size_mb:.2f} MB)")
    return output_path


def benchmark_tflite(
    tflite_path: Union[str, Path],
    input_shape: tuple = (1, 224, 224, 3),  # NHWC
    n_runs: int = 20,
    warmup: int = 3,
) -> dict:
    """Runs latency benchmark using TFLite interpreter."""
    import tensorflow as tf

    tflite_path = Path(tflite_path)
    interpreter = tf.lite.Interpreter(model_path=str(tflite_path))
    interpreter.allocate_tensors()

    input_details = interpreter.get_input_details()
    dummy = np.random.randn(*input_shape).astype(np.float32)

    latencies = []
    for i in range(warmup + n_runs):
        interpreter.set_tensor(input_details[0]["index"], dummy)
        t0 = time.perf_counter()
        interpreter.invoke()
        latencies.append((time.perf_counter() - t0) * 1000)

    latencies = latencies[warmup:]
    result = {
        "mean_ms": float(np.mean(latencies)),
        "std_ms": float(np.std(latencies)),
        "min_ms": float(np.min(latencies)),
        "max_ms": float(np.max(latencies)),
    }
    print(f"[Benchmark] Latency ({n_runs} runs): {result['mean_ms']:.1f} ± {result['std_ms']:.1f} ms")
    return result


def save_model_manifest(
    output_path: Union[str, Path],
    tflite_files: dict,  # e.g. {"float32": path, "float16": path, "int8": path}
    class_names: list,
    malignant_indices: list = [0, 1, 2, 3],
    clinical_threshold: float = 0.255,
    uncertainty_threshold: float = 0.45,
    entropy_max: float = 0.92,
) -> Path:
    """
    Generates model_manifest.json — single source of truth for the React Native app.
    Includes SHA-256 hashes for all exported TFLite variants.
    """
    output_path = Path(output_path)
    output_path.parent.mkdir(parents=True, exist_ok=True)

    models_info = {}
    for precision, fpath in tflite_files.items():
        p = Path(fpath)
        if p.exists():
            models_info[precision] = {
                "file_name": p.name,
                "size_mb": round(p.stat().st_size / 1e6, 2),
                "sha256": compute_sha256(p),
            }

    manifest = {
        "model_name": "ProjectVarnNet",
        "backbone": "MobileNetV3-Large (Custom Fairness-Attention)",
        "version": "1.0.0",
        "num_classes": len(class_names),
        "class_names": class_names,
        "malignant_indices": malignant_indices,
        "benign_indices": [i for i in range(len(class_names)) if i not in malignant_indices],
        "input_contract": {
            "tensor_shape": [1, 224, 224, 3],
            "layout": "NHWC",
            "data_type": "float32",
            "color_format": "RGB",
            "normalization": {
                "mean": [0.485, 0.456, 0.406],
                "std": [0.229, 0.224, 0.225],
            },
        },
        "thresholds": {
            "clinical_malignant_threshold": clinical_threshold,
            "uncertainty_top_confidence_threshold": uncertainty_threshold,
            "max_entropy_threshold": entropy_max,
        },
        "artifacts": models_info,
        "last_updated": time.strftime("%Y-%m-%d %H:%M:%S"),
    }

    output_path.write_text(json.dumps(manifest, indent=2))
    print(f"[Manifest] ✓ Generated model manifest → {output_path}")
    return output_path
