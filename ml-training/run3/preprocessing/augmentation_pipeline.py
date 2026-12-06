"""
augmentation_pipeline.py — Albumentations Augmentation Pipeline
----------------------------------------------------------------
Implements fairness-aware augmentation targeting:
  1. Spatial diversity (rotation, flip, zoom, elastic)
  2. Colour diversity simulating Fitzpatrick I-VI range
  3. Lesion-focused augmentations (cutout, GridMask)
  4. Mixup (implemented at batch level in trainer.py)

Two pipelines:
  - get_train_transforms(): Heavy augmentation for training
  - get_val_transforms():   Minimal (resize + normalise only)
"""

import albumentations as A
from albumentations.pytorch import ToTensorV2

IMAGENET_MEAN = (0.485, 0.456, 0.406)
IMAGENET_STD  = (0.229, 0.224, 0.225)
INPUT_SIZE    = 224


def get_train_transforms(input_size: int = INPUT_SIZE) -> A.Compose:
    """
    Full augmentation pipeline for training.

    Spatial:
      - Random rotation ±180° (skin lesions are rotation-invariant)
      - Horizontal + vertical flips
      - Random scale (zoom 80–100%)

    Colour and focus:
      - Brightness and contrast variation
      - Mild hue and saturation variation
      - Camera-noise simulation

    Returns:
        albumentations.Compose pipeline that returns dict with
        'image' key as uint8 numpy array, converted to normalised tensor.
    """
    return A.Compose([
        A.RandomResizedCrop(
            size=(input_size, input_size),
            scale=(0.8, 1.0),
            ratio=(0.9, 1.1),
            p=1.0,
        ),
        A.HorizontalFlip(p=0.5),
        A.VerticalFlip(p=0.5),
        A.Rotate(limit=180, p=0.9),
        A.RandomBrightnessContrast(
            brightness_limit=0.2,
            contrast_limit=0.2,
            p=0.7,
        ),
        A.HueSaturationValue(
            hue_shift_limit=10,
            sat_shift_limit=15,
            val_shift_limit=10,
            p=0.5,
        ),
        A.GaussNoise(std_range=(0.02, 0.08), p=0.3),
        A.Normalize(mean=IMAGENET_MEAN, std=IMAGENET_STD),
        ToTensorV2(),
    ])


def get_val_transforms(input_size: int = INPUT_SIZE) -> A.Compose:
    """
    Minimal validation/test pipeline.
    Only resize + normalise — no stochastic augmentation.
    """
    return A.Compose([
        A.Resize(height=input_size, width=input_size),
        A.Normalize(mean=IMAGENET_MEAN, std=IMAGENET_STD),
        ToTensorV2(),
    ])


def get_tta_transforms(input_size: int = INPUT_SIZE) -> list:
    """
    Test-Time Augmentation (TTA) transforms.
    Returns a list of 8 deterministic pipelines:
      original, h-flip, v-flip, both-flip, +90°, -90°, +90°+hflip, -90°+hflip

    Usage in inference:
        preds = []
        for tta in get_tta_transforms():
            aug = tta(image=img_rgb)['image'].unsqueeze(0)
            preds.append(model(aug))
        final_pred = torch.stack(preds).mean(0)
    """
    base = [
        A.Normalize(mean=IMAGENET_MEAN, std=IMAGENET_STD),
        ToTensorV2(),
    ]

    def _compose(geo_transforms):
        return A.Compose(
            [A.Resize(input_size, input_size)] + geo_transforms + base
        )

    return [
        _compose([]),
        _compose([A.HorizontalFlip(p=1.0)]),
        _compose([A.VerticalFlip(p=1.0)]),
        _compose([A.HorizontalFlip(p=1.0), A.VerticalFlip(p=1.0)]),
        _compose([A.Rotate(limit=(90, 90), p=1.0)]),
        _compose([A.Rotate(limit=(-90, -90), p=1.0)]),
        _compose([A.Rotate(limit=(90, 90), p=1.0), A.HorizontalFlip(p=1.0)]),
        _compose([A.Rotate(limit=(-90, -90), p=1.0), A.HorizontalFlip(p=1.0)]),
    ]
