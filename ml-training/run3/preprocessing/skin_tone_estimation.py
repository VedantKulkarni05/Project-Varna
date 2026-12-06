"""
ITA° (Individual Typology Angle) based skin tone estimation.
Maps continuous ITA score to approximate Fitzpatrick type (I-VI).
"""

import cv2
import numpy as np


def estimate_ita(image: np.ndarray, lesion_mask: np.ndarray) -> float:
    """Estimate ITA using surrounding skin pixels (inverse lesion mask)."""
    if image is None or image.size == 0:
        raise ValueError("Input image is empty.")
    if lesion_mask is None or lesion_mask.size == 0:
        raise ValueError("Lesion mask is empty.")

    lab = cv2.cvtColor(image, cv2.COLOR_BGR2LAB).astype(np.float32)
    skin_mask = (lesion_mask == 0)
    if np.count_nonzero(skin_mask) < 10:
        return 0.0

    l_vals = lab[:, :, 0][skin_mask]
    b_vals = lab[:, :, 2][skin_mask]
    b_vals = np.where(np.abs(b_vals) < 1e-5, 1e-5, b_vals)
    ita = np.degrees(np.arctan((l_vals - 50.0) / b_vals))
    return float(np.nanmean(ita))


def ita_to_fitzpatrick(ita: float) -> int:
    """Returns 0-5 corresponding to Fitzpatrick I-VI."""
    if ita > 55:
        return 0
    if 41 < ita <= 55:
        return 1
    if 28 < ita <= 41:
        return 2
    if 10 < ita <= 28:
        return 3
    if -30 < ita <= 10:
        return 4
    return 5


def create_peripheral_skin_mask(image: np.ndarray, margin_fraction: float = 0.15) -> np.ndarray:
    """
    Creates a mask selecting the outer perimeter (margins) of a dermoscopic image,
    which reliably represents healthy background skin rather than the central lesion.
    Returns binary mask: 1 = peripheral skin, 0 = central lesion zone.
    """
    h, w = image.shape[:2]
    mask = np.zeros((h, w), dtype=np.uint8)
    my = max(1, int(h * margin_fraction))
    mx = max(1, int(w * margin_fraction))
    
    # Outer margins are marked as skin (1)
    mask[:my, :] = 1
    mask[-my:, :] = 1
    mask[:, :mx] = 1
    mask[:, -mx:] = 1
    return mask


def estimate_skin_tone_from_image(
    image: np.ndarray,
    lesion_mask: np.ndarray = None,
) -> tuple:
    """
    Estimate both continuous ITA score and categorical Fitzpatrick type (0-5)
    for a given image. If lesion_mask is not provided, extracts skin from the peripheral margins.
    
    Returns:
        (ita_score: float, fitzpatrick_type: int)
    """
    if image is None or image.size == 0:
        return 0.0, 2  # Fallback to medium tone if empty
    
    if lesion_mask is None or lesion_mask.size == 0:
        # Use peripheral margin mask
        peri_mask = create_peripheral_skin_mask(image)
        # Invert so lesion_mask == 0 identifies skin
        effective_mask = 1 - peri_mask
    else:
        effective_mask = lesion_mask

    ita = estimate_ita(image, effective_mask)
    fitz = ita_to_fitzpatrick(ita)
    return ita, fitz


def impute_dataframe_skin_tones(
    df,
    image_path_col: str = "image_path",
    skin_tone_col: str = "skin_tone",
    verbose: bool = True,
):
    """
    Scans a pandas DataFrame and calculates actual Fitzpatrick skin tones (0-5)
    for any rows where skin_tone < 0 or missing, replacing static arbitrary fallbacks.
    """
    import os
    
    df = df.copy()
    missing_mask = (df[skin_tone_col] < 0) | df[skin_tone_col].isna()
    n_missing = missing_mask.sum()
    
    if verbose:
        print(f"[SkinToneImputer] Found {n_missing:,} rows requiring skin tone estimation...")
        
    if n_missing == 0:
        return df

    estimated_tones = []
    indices = df[missing_mask].index
    
    for i, idx in enumerate(indices):
        path = df.at[idx, image_path_col]
        tone = 2  # default fallback if unreadable
        if isinstance(path, str) and os.path.exists(path):
            img = cv2.imread(path)
            if img is not None:
                _, tone = estimate_skin_tone_from_image(img)
        df.at[idx, skin_tone_col] = tone
        
        if verbose and (i + 1) % 1000 == 0:
            print(f"  Processed {i + 1:,} / {n_missing:,} missing tones...")

    if verbose:
        print(f"[SkinToneImputer] Imputation complete. Final tone distribution:")
        print(df[skin_tone_col].value_counts().sort_index())

    return df

