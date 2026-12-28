# Project Varna — Gatekeeper Technical Specification & Calibration Guide

**Version:** 2.1 (Calibrated November 2026)  
**Status:** Active & Verified in Standalone Mobile Production (`src/ml/gatekeeperPolicy.ts`, `src/ml/gatekeeper.ts`)  
**Parity Target:** Synchronized with Python reference implementation (`temp/test_model.py`) and validated by automated test suite (`__tests__/ml/ml-policy.test.js`).

**Mobile app risk threshold:** `0.575`, loaded from `assets/models/model_manifest.json`. A `0.2550` threshold appearing in Kaggle/training materials is a separate training/calibration value and is not the deployed mobile app threshold. The inference diagram below describes the mobile app.

---

## 1. Executive Summary & Purpose

In dermatological computer vision, closed-world neural networks (such as `ProjectVarnaNet`) are trained on curated clinical lesion databases (HAM10000, ISIC 2019, PAD-UFES-20). When exposed to unconstrained real-world user photos, standard CNNs suffer from a well-known failure mode: **they generate confident predictions on arbitrary non-skin objects (cars, furniture, pets) and healthy, unmarked skin.**

The **Project Varna Gatekeeper** is an offline, multi-tier validation system that operates directly on the mobile edge before and after neural network execution. It performs three critical safety functions:
1. **Input Plausibility:** Validates that the submitted photograph actually contains human skin with sufficient chrominance signal.
2. **Lesion Presence & Clarity:** Ensures the photograph contains a distinct focal lesion rather than unmarked clear skin, uniform blur, or cluttered artificial objects.
3. **Uncertainty & Entropy Rejection:** Catches out-of-distribution or ambiguous inputs where the classifier's output probability distribution exhibits high entropy.

---

## 2. Multi-Tier Gatekeeper Architecture

```text
User Image (Camera Capture / Gallery Selection)
                      │
                      ▼
┌────────────────────────────────────────────────────────┐
│ Stage 0: Guide Crop & Dimension Validation             │
│ • Crop to scan guide aspect ratio                      │
│ • Minimum source dimension check (≥ 96px)              │
└─────────────────────┬──────────────────────────────────┘
                      │ Passed
                      ▼
┌────────────────────────────────────────────────────────┐
│ Stage 1: Dual-Space Chrominance Detection (YCrCb + HSV)│
│ • YCrCb skin mask (Chrominance: Cr [133..173], Cb)     │
│ • HSV skin mask (Hue [0..19, 167..179], Sat [38..230]) │
│ • Agreed Skin Coverage: ≥ 15% OR Single Detector: ≥ 22%│
└─────────────────────┬──────────────────────────────────┘
                      │ Passed (Rejection: no_skin_detected)
                      ▼
┌────────────────────────────────────────────────────────┐
│ Stage 2: Structural Complexity & Focal Contrast Checks │
│ • Contrast Variance: ≥ 120 (Rejects flat/blurry frames)│
│ • Canny Edge Density: 0.0003 to 0.25 (Rejects clutter) │
│ • Focal Contrast: ≥ 3.5 OR Center Variance: ≥ 60.0     │
│   (Rejects unmarked clear skin lacking a lesion)       │
└─────────────────────┬──────────────────────────────────┘
                      │ Passed (Rejection: poor_quality, clear_skin, artificial_object)
                      ▼
┌────────────────────────────────────────────────────────┐
│ Preprocessing & Model Inference                        │
│ • Resize 224×224 RGB, Float32, ImageNet Normalization  │
│ • On-device TFLite inference (ProjectVarnaNet)         │
│ • Softmax 8-class probability distribution vector      │
└─────────────────────┬──────────────────────────────────┘
                      │
                      ▼
┌────────────────────────────────────────────────────────┐
│ Stage 3: Post-Inference Uncertainty Gatekeeper         │
│ • Minimum Top-Class Confidence: ≥ 35%                  │
│ • Maximum Normalized Shannon Entropy: ≤ 0.94           │
└─────────────────────┬──────────────────────────────────┘
                      │ Passed (Rejection: low_confidence)
                      ▼
┌────────────────────────────────────────────────────────┐
│ Clinical Risk Engine & Output Presentation             │
│ • Sum malignant indices [0..3]: MEL, NV*, BCC, AKIEC   │
│ • Threshold: 0.575 (High Risk vs Low Risk / Uncertain) │
└────────────────────────────────────────────────────────┘
```

---

## 3. Recalibrated Thresholds & Clinical Rationale

In November 2026, real-world testing of the preview APK on biopsy-confirmed cancerous skin lesions revealed a critical operational issue: **3 to 4 out of every 5 actual cancer photographs were rejected by the gatekeeper**.

An exhaustive analysis of clinical lesion photography explained this behavior:
1. **Severe Chrominance Deviation:** Advanced melanomas, ulcerated basal cell carcinomas, necrotic tissues, and hemorrhagic scabs are black, purple, or deep brown—falling far outside normal Fitzpatrick skin-tone chrominance bounds.
2. **Dermoscopic Vignetting:** High-quality dermatoscopy captures feature circular black aperture borders that consume 40% to 60% of the peripheral frame.
3. **Focal vs Diffuse Boundaries:** Early-stage pink basal cell carcinomas (erythematous) have subtle edge transitions ($\Delta L < 8.0$), while nodular lesions coupled with ultrasound gel have very few Canny edges.
4. **Split Probability Uncertainty:** Early-stage lesions often distribute probability mass between adjacent classes (e.g. 38% Melanoma, 34% Nevus), causing top-class confidence to fall below strict 45% gates.

To resolve these clinical false negatives without sacrificing protection against non-skin objects, the thresholds were recalibrated as follows:

| Metric | Code Constant | Previous Value | Recalibrated Value | Clinical Justification |
| :--- | :--- | :--- | :--- | :--- |
| **Minimum Source Dimension** | `MIN_SOURCE_DIMENSION` | `224px` | **`96px`** | Allows cropped clinical dataset samples (ISIC, HAM10000, PAD-UFES) and digital camera zoom crops to process cleanly without artificial size failures. |
| **Agreed Skin Fraction** | `minAgreedSkinFraction` | `0.40` (40%) | **`0.15` (15%)** | Dark nodular melanomas and circular dermoscopy borders leave only 20–35% visible normal skin. 15% agreement passes valid lesions while rejecting cars, text, and toys (<5%). |
| **Single Detector Skin Fraction** | `minSingleDetectorSkinFraction` | `0.45` (45%) | **`0.22` (22%)** | Fallback if unusual lighting causes one color space to fail while the other detects clear human skin tissue. |
| **Contrast Variance** | `minVariance` | `150` | **`120`** | Prevents rejection of lesions captured under soft, diffuse, or clinical ring lighting. |
| **Minimum Edge Density** | `minEdgeDensity` | `0.0010` (0.10%) | **`0.0003` (0.03%)** | Allows smooth, gel-coupled dermatoscopic melanoma captures and nodular basal cell carcinomas. |
| **Maximum Edge Density** | `maxEdgeDensity` | `0.20` (20%) | **`0.25` (25%)** | Allows crusted, scaly, or hyperkeratotic skin cancers (e.g. squamous cell carcinoma, actinic keratosis) without mistaking them for artificial objects. |
| **Focal Contrast** | `minFocalContrast` | `8.0` | **`3.5`** | Detects subtle, erythematous (pink), or hypopigmented lesions against surrounding skin. |
| **Center Variance** | `minCenterVariance` | `200.0` | **`60.0`** | Detects large lesions filling the majority of the crop frame where center-to-periphery luminance difference is subtle. |
| **Minimum Top Confidence** | `minTopConfidence` | `0.45` (45%) | **`0.35` (35%)** | Prevents early/borderline cancers with split class probabilities from being killed before reaching the clinical risk engine. |
| **Maximum Normalized Entropy** | `maxNormalizedEntropy` | `0.92` | **`0.94`** | Allows equivocal distributions to enter downstream risk evaluation where they are triaged into the "Uncertain (Needs Further Evaluation)" bucket. |

---

## 4. Mathematical Formulations & Implementations

### 4.1 Dual Color-Space Skin Detection

Skin detection evaluates both YCrCb and HSV representations of the input image $I$:

$$\text{Mask}_{\text{YCrCb}}(x,y) = \begin{cases} 1 & \text{if } Y \in [0, 255] \land Cr \in [133, 173] \land Cb \in [77, 127] \\ 0 & \text{otherwise} \end{cases}$$

$$\text{Mask}_{\text{HSV}}(x,y) = \begin{cases} 1 & \text{if } (H \in [0, 19] \lor H \in [167, 179]) \land S \in [38, 230] \land V \in [51, 255] \\ 0 & \text{otherwise} \end{cases}$$

$$\text{Agreed Coverage} = \frac{1}{W \cdot H} \sum_{x,y} \left( \text{Mask}_{\text{YCrCb}}(x,y) \land \text{Mask}_{\text{HSV}}(x,y) \right)$$

$$\text{Coverage}_{\text{passed}} = (\text{Agreed Coverage} \ge 0.15) \lor (\max(f_{\text{YCrCb}}, f_{\text{HSV}}) \ge 0.22)$$

### 4.2 Structural Complexity & Edge Density

Using grayscale luminance $G(x,y)$:

$$\text{Variance} = \frac{1}{W \cdot H} \sum_{x,y} (G(x,y) - \mu_G)^2$$

$$\text{Edge Density} = \frac{1}{W \cdot H} \sum_{x,y} \text{Canny}_{100, 200}(G(x,y))$$

$$\text{Structural}_{\text{passed}} = (\text{Variance} \ge 120) \land (\text{Edge Density} \in [0.0003, 0.25])$$

### 4.3 Focal Contrast & Lesion Centering

To differentiate genuine lesions from clear unmarked skin without requiring an expensive semantic segmentation neural network, the image is partitioned into a central Region of Interest ($\text{ROI}_{\text{center}}$, central 50% area) and a surrounding peripheral border ($\text{ROI}_{\text{periphery}}$):

$$\Delta L_{\text{focal}} = |\mu_{\text{center}} - \mu_{\text{periphery}}|$$

$$\text{Lesion}_{\text{present}} = (\Delta L_{\text{focal}} \ge 3.5) \lor (\text{Variance}_{\text{center}} \ge 60.0)$$

### 4.4 Normalized Shannon Entropy

Given softmax probability output vector $P = [p_0, p_1, \dots, p_7]$:

$$H(P) = -\sum_{i=0}^{7} p_i \ln(p_i + \epsilon), \quad \epsilon = 10^{-8}$$

$$\hat{H}(P) = \frac{H(P)}{\ln(8)}$$

$$\text{Confidence}_{\text{passed}} = (\max_i p_i \ge 0.35) \land (\hat{H}(P) \le 0.94)$$

---

## 5. Diagnostic Rejection Catalog & User Copy

The gatekeeper maps internal validation failures to structured, clinically actionable user guidance:

| Internal Code | User-Facing Rejection Title | Actionable Guidance Prompt | Root Cause |
| :--- | :--- | :--- | :--- |
| `no_skin_detected` | **No Skin Detected** | *"No skin detected in the image. Please ensure you are photographing a skin lesion directly."* | Both YCrCb and HSV skin masks failed to achieve 15% agreement or 22% single coverage. |
| `poor_quality` | **Poor Image Quality** | *"Image is too blurry, dark, or lacks detail. Please hold steady and capture in good lighting."* | Grayscale variance < 120 or Canny edge density < 0.0003. |
| `clear_skin` | **No Visible Lesion** | *"No distinct lesion detected. Please ensure the lesion is centered inside the guide frame."* | Focal contrast < 3.5 and center variance < 60.0 (image appears to be unmarked clear skin). |
| `artificial_object` | **Complex Object Detected** | *"Image contains too many complex patterns or harsh edges. Please photograph the skin lesion directly."* | Canny edge density > 0.25 (artificial textures, watches, text, mesh). |
| `low_confidence` | **Assessment Uncertain** | *"Assessment uncertain. The image could not be classified with sufficient certainty. Please retake with clearer lighting and focus."* | Top probability < 35% or normalized Shannon entropy > 0.94. |

---

## 6. Implementation Sync & Quality Verification

To ensure zero drift across development, research, and production:

1. **TypeScript Production Module:**  
   [`src/ml/gatekeeperPolicy.ts`](file:///home/vedant/Documents/Project-Varna/Project-Varna/src/ml/gatekeeperPolicy.ts) defines canonical constants and pure validation functions.  
   [`src/ml/gatekeeper.ts`](file:///home/vedant/Documents/Project-Varna/Project-Varna/src/ml/gatekeeper.ts) executes OpenCV routines via `react-native-fast-opencv`.

2. **Python Reference Script:**  
   [`temp/test_model.py`](file:///home/vedant/Documents/Project-Varna/Project-Varna/temp/test_model.py) implements the identical dual-space skin mask, Canny parameters, focal contrast, and entropy limits.

3. **Automated Verification:**  
   `__tests__/ml/ml-policy.test.js` contains 50 automated unit tests testing:
   - Boundary acceptance (0.15 agreement, 0.22 single detector, 120 variance, 0.0003 edge density, 3.5 focal contrast, 35% confidence).
   - Rejection diagnostics (correct reason string emitted for each failure mode).
   - Synthetic image fixture contracts.

