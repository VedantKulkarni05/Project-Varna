# Requirements and expected outputs

## 1. Scope

The gatekeeper answers one operational question:

> Is this camera image a sufficiently clear, centred photograph of one visible skin lesion for the existing lesion classifier?

It must not output a cancer probability, risk level, diagnosis, reassurance, or a statement that skin is healthy. `skin_no_visible_lesion` means only that no suitable focal lesion is visible in the submitted image.

## 2. Model input

The deployed model input must be defined once in a generated manifest, not hard-coded separately in Python and TypeScript.

| Property | v1 requirement |
|---|---|
| Image source | Local camera/photo-library image; no network required |
| Crop | Same deterministic square crop/guide used in the app; retain raw capture separately |
| Colour | RGB |
| Tensor | Float32, NHWC `[1, 224, 224, 3]` unless the export manifest says otherwise |
| Normalization | Store exact mean/std or `[0,1]` rule in manifest; use identical training and mobile transformation |
| Augmentation | Training only; never apply random augmentation in validation, test, or app inference |

The current app crops the centre square in `src/ml/scanImage.ts`. Training data must be prepared with the same crop. If the app crop algorithm changes, regenerate gatekeeper inputs and rerun evaluation.

## 3. Stable action classes

Use exactly this order for v1. Persist it in `gatekeeper_manifest.json` and never infer it from directory order.

| Index | `action_label` | App action | Meaning |
|---:|---|---|---|
| 0 | `valid_lesion_photo` | accept → lesion model | One visible focal lesion/spot is in the guide and the image is usable. It need not be malignant or pathology-confirmed. |
| 1 | `skin_no_visible_lesion` | stop | Skin is present but no clear focal lesion is visible/centred. Includes normal hands, wrists, arms, shaved/waxed skin, and hairy skin when no focal lesion is visible. |
| 2 | `non_skin` | stop | Object, scene, animal, screen, wall, fabric, toy, watch, earbud, food, etc.; skin may occupy a minor/irrelevant part. |
| 3 | `poor_quality` | stop | A possible lesion/skin is present but the capture is unusable: severe blur, darkness, glare, occlusion, distance, multi-lesion framing, or lesion outside guide. |

`skin_no_visible_lesion` and `poor_quality` are both rejected by the lesion classifier but need separate user messages and separate evaluation metrics.

## 4. Expected model output

The TFLite model returns four logits. The app applies softmax and creates:

```json
{
  "predicted_index": 0,
  "predicted_label": "valid_lesion_photo",
  "probabilities": {
    "valid_lesion_photo": 0.91,
    "skin_no_visible_lesion": 0.05,
    "non_skin": 0.01,
    "poor_quality": 0.03
  },
  "confidence": 0.91,
  "action": "accept_for_lesion_model"
}
```

Required actions:

- Accept only when `valid_lesion_photo` is the top class **and** its calibrated acceptance threshold is met.
- Otherwise reject. A low-confidence or near-tie result must map to `uncertain_retake`, even though it is not a fifth training class.
- Thresholds are calibration parameters selected on validation data only and stored in the manifest. Do not hard-code a guessed threshold such as `0.50`.
- Do not run the eight-class model to obtain gatekeeper confidence. That creates the very invalid risk prediction the gatekeeper is intended to prevent.

## 5. User-facing messages

| Output/action | Safe wording |
|---|---|
| `valid_lesion_photo` | Continue silently to the research-model result. |
| `skin_no_visible_lesion` | “No clear lesion is visible in this photo. Centre one visible spot inside the guide and retake the photo.” |
| `non_skin` | “Please photograph one visible skin lesion inside the guide.” |
| `poor_quality` | “This photo is not suitable for assessment. Improve focus and lighting, remove glare, and keep one lesion in the guide.” |
| `uncertain_retake` | “The photo cannot be reliably checked. Please retake it with one centred lesion in good light.” |

Never display “healthy,” “benign,” “safe,” or a lesion-risk score for a rejected image.

## 6. Non-goals

- Do not merge gatekeeper images into the eight-class lesion dataset.
- Do not label `valid_lesion_photo` as malignant/benign unless independently required for another approved study.
- Do not use Grad-CAM in the mobile gatekeeper. It is not necessary for acceptance/rejection.
- Do not claim clinical diagnosis, screening, or medical validation.
