"""
trainer.py — Optimization, Balanced Sampling & Training Step
============================================================
Provides balanced sampling to counter severe class imbalance
(e.g., 19k Melanocytic Nevi vs 350 Dermatofibroma) and gradient
stabilization for multi-task fairness optimization.
"""

from __future__ import annotations

from typing import Dict, Optional, Union
import torch
import torch.nn as nn
from torch.utils.data import DataLoader, Dataset, WeightedRandomSampler
import numpy as np


def build_optimizer(model: nn.Module, config: Dict) -> torch.optim.Optimizer:
    lr = config.get("training", {}).get("learning_rate", 3e-4)
    weight_decay = config.get("training", {}).get("weight_decay", 1e-4)
    return torch.optim.AdamW(model.parameters(), lr=lr, weight_decay=weight_decay)


def build_scheduler(
    optimizer: torch.optim.Optimizer, config: Dict
) -> torch.optim.lr_scheduler._LRScheduler:
    epochs = config.get("training", {}).get("epochs", 30)
    return torch.optim.lr_scheduler.CosineAnnealingWarmRestarts(
        optimizer,
        T_0=max(1, epochs // 5),
        T_mult=1,
        eta_min=1e-6,
    )


def build_weighted_sampler(
    labels: Union[torch.Tensor, np.ndarray, list],
    num_classes: int = 8,
    smoothing_power: float = 0.5,
    replacement: bool = True,
) -> WeightedRandomSampler:
    """
    Constructs a WeightedRandomSampler using smoothed inverse-frequency weights:
        w_c = (Total / (num_classes * count_c)) ** smoothing_power
    
    Using smoothing_power=0.5 (square-root smoothing) avoids extreme oversampling
    of ultra-minority classes (like DF with 350 samples) while ensuring the model
    receives sufficient gradient signals from rare malignant and benign classes.
    """
    if isinstance(labels, (list, tuple)):
        labels = np.array(labels)
    elif isinstance(labels, torch.Tensor):
        labels = labels.cpu().numpy()

    # Count samples per class
    counts = np.bincount(labels, minlength=num_classes).astype(np.float32)
    counts = np.maximum(counts, 1.0)
    total = len(labels)

    # Compute smoothed inverse frequency weights
    inv_freq = (total / (num_classes * counts)) ** smoothing_power
    sample_weights = inv_freq[labels]
    sample_weights = torch.as_tensor(sample_weights, dtype=torch.double)

    return WeightedRandomSampler(
        weights=sample_weights,
        num_samples=total,
        replacement=replacement,
    )


def training_step(
    model: nn.Module,
    batch: Union[Dict[str, torch.Tensor], list, tuple],
    criterion: nn.Module,
    device: torch.device,
    scaler: Optional[torch.cuda.amp.GradScaler] = None,
) -> tuple[torch.Tensor, torch.Tensor, torch.Tensor, dict]:
    """
    Executes a single forward + loss calculation step with support for
    mixed-precision (AMP) and both dict and tuple batch formats.
    """
    if isinstance(batch, dict):
        images = batch["image"].to(device, non_blocking=True)
        risk_labels = batch["class_idx"].to(device, non_blocking=True)
        tone_labels = batch["skin_tone"].to(device, non_blocking=True)
    else:
        images, risk_labels, tone_labels = batch
        images = images.to(device, non_blocking=True)
        risk_labels = risk_labels.to(device, non_blocking=True)
        tone_labels = tone_labels.to(device, non_blocking=True)

    use_amp = scaler is not None and device.type == "cuda"

    with torch.cuda.amp.autocast(enabled=use_amp):
        risk_logits, tone_logits = model(images)
        loss, breakdown = criterion(risk_logits, tone_logits, risk_labels, tone_labels)

    return loss, risk_logits, tone_logits, breakdown
