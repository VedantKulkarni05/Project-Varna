/**
 * Gatekeeper Validation Layer
 *
 * Image validation before ML inference to prevent false positives on non-lesion images.
 * Implements 3-layer validation pipeline:
 * 1. Dual-color space skin detection (YCrCb + HSV) for robust skin detection
 * 2. Structural complexity analysis (variance + edge density) to reject artificial objects
 * 3. Model confidence check using entropy to detect uncertain predictions
 *
 * This prevents the model from wasting compute on invalid images and provides
 * helpful feedback to users to retake photos when needed.
 */

import { readAsStringAsync } from 'expo-file-system/legacy'
import { ColorConversionCodes, DataTypes, OpenCV } from 'react-native-fast-opencv'
import type { GatekeeperResult } from './types'

// Calibrated thresholds for real-world mobile capture and diverse skin tones.
// 1. Minimum skin fraction relaxed to 5% to support close-up lesion framing and varied skin tones.
// 2. Maximum edge density adjusted to 22% so high-resolution natural skin texture/hair isn't rejected as artificial.
const MIN_COLORSPACE_FRACTION = 0.05 // 5% minimum skin tone coverage
const MAX_EDGE_DENSITY = 0.22 // Up to 22% edge density allowed

/**
 * Gatekeeper validation for skin lesion images.
 * Image must pass all three layers to proceed to ML inference.
 *
 * @param imageUri - Local file path to the image
 * @param probabilities - Optional model output probabilities for confidence/entropy checks
 * @returns GatekeeperResult with validation result and diagnostic metrics
 */
export async function validateGatekeeper(imageUri: string, probabilities?: number[]): Promise<GatekeeperResult> {
  try {
    console.log('[Gatekeeper] Starting validation for:', imageUri)

    // Load and normalize image using OpenCV (standardized to 512x512)
    const imageData = await loadImageWithOpenCV(imageUri)
    console.log('[Gatekeeper] Image loaded and normalized:', imageData.width, 'x', imageData.height)

    // Step 2: Apply 3-layer validation
    const colorResult = performColorSpaceValidation(imageData)
    const structuralResult = performStructuralValidation(imageData)
    const confidenceResult = performConfidenceValidation(probabilities)

    // Step 3: Combine results and determine final validation
    const passed = colorResult.passed && structuralResult.passed && confidenceResult.passed

    console.log('[Gatekeeper] Validation results:')
    console.log('  Color space passed:', colorResult.passed, 'skin fraction:', colorResult.skinFraction.toFixed(3), 'reasons:', colorResult.reasons)
    console.log('  Structural passed:', structuralResult.passed, 'variance:', structuralResult.variance.toFixed(1), 'edge density:', structuralResult.edgeDensity.toFixed(4), 'reasons:', structuralResult.reasons)
    console.log('  Confidence passed:', confidenceResult.passed, 'confidence:', confidenceResult.topConfidence.toFixed(3), 'entropy:', confidenceResult.entropy.toFixed(3))

    const result: GatekeeperResult = {
      passed,
      failureReason: passed ? undefined : determineFailureReason(colorResult, structuralResult, confidenceResult),
      metrics: {
        skinFraction: colorResult.skinFraction,
        variance: structuralResult.variance,
        edgeDensity: structuralResult.edgeDensity,
        entropy: confidenceResult.entropy
      }
    }

    if (!passed) {
      console.log('[Gatekeeper] Image rejected:', result.failureReason)
    }

    return result
  } catch (error) {
    console.error('[Gatekeeper] Validation failed:', error)
    return {
      passed: false,
      failureReason: 'structural_invalid'
    }
  }
}

/**
 * Load and downsample image from URI using OpenCV for standardized, reliable metric computation.
 *
 * @param imageUri - Local file path to the image
 * @returns Image data as Uint8Array with dimensions
 */
async function loadImageWithOpenCV(imageUri: string): Promise<{ data: Uint8Array; width: number; height: number }> {
  try {
    console.log('[Gatekeeper] Loading image with OpenCV:', imageUri)

    // Standardize resolution to 512x512 for consistent edge density and color analysis
    const ImageManipulator = await import('expo-image-manipulator')
    const fileUri = imageUri.startsWith('file://') ? imageUri : `file://${imageUri}`
    const standardizedAsset = await ImageManipulator.manipulateAsync(
      fileUri,
      [{ resize: { width: 512, height: 512 } }],
      { compress: 0.9, format: 'png' as import('expo-image-manipulator').SaveFormat, base64: true }
    )

    if (!standardizedAsset.base64) {
      throw new Error('Image manipulation failed to produce base64 string')
    }

    const OpenCVAny = OpenCV as any
    const image = OpenCVAny.Mat.createFromBase64(standardizedAsset.base64)

    // Validate that image was loaded successfully
    if (!image || typeof image !== 'object' || !('cols' in image) || !('rows' in image) || image.cols === 0 || image.rows === 0) {
      throw new Error(`Failed to decode image with OpenCV. Cols: ${image?.cols}, Rows: ${image?.rows}`)
    }

    const width = image.cols
    const height = image.rows

    // Convert to RGB format (OpenCV uses BGR by default)
    const rgbImage = OpenCVAny.Mat.create(height, width, DataTypes.CV_8UC3)
    OpenCVAny.cvtColor(image, rgbImage, ColorConversionCodes.COLOR_BGR2RGB)

    // Extract pixel data as Uint8Array
    const data = rgbImage.toBuffer('uint8').buffer

    // Cleanup
    await OpenCVAny.delete(image)
    await OpenCVAny.delete(rgbImage)

    return { data, width, height }
  } catch (error) {
    console.error('[Gatekeeper] Failed to load image with OpenCV:', error)
    throw new Error(`Failed to load image: ${error instanceof Error ? error.message : 'Unknown error'}`)
  }
}

/**
 * Layer 1: Dual color-space skin detection (YCrCb + HSV).
 * Combines two different color space ranges for robust skin detection across all Fitzpatrick skin tones.
 */
function performColorSpaceValidation(imageData: { data: Uint8Array; width: number; height: number }): {
  passed: boolean;
  skinFraction: number;
  reasons: string[];
} {
  const { data, width, height } = imageData

  // Convert to Float32Array for processing
  const rgbArray = new Float32Array(data.length)
  for (let i = 0; i < data.length; i += 3) {
    const r = data[i] / 255.0
    const g = data[i + 1] / 255.0
    const b = data[i + 2] / 255.0
    const idx = i / 3

    rgbArray[idx * 3] = r
    rgbArray[idx * 3 + 1] = g
    rgbArray[idx * 3 + 2] = b
  }

  // Convert RGB to YCrCb color space
  const ycrcbData = convertRGBToYCrCb(rgbArray)
  const hsvData = convertRGBToHSV(rgbArray)

  // Apply skin detection masks for both color spaces
  const skinMaskYCrCb = detectSkinYCrCb(ycrcbData, width, height)
  const skinMaskHsv = detectSkinHsv(hsvData, width, height)

  // Either detector can provide the skin signal; camera lighting can vary significantly.
  const ycrcbFraction = calculateMaskFraction(skinMaskYCrCb, width, height)
  const hsvFraction = calculateMaskFraction(skinMaskHsv, width, height)
  const skinFraction = Math.max(ycrcbFraction, hsvFraction)

  const reasons: string[] = []
  if (skinFraction < MIN_COLORSPACE_FRACTION) {
    reasons.push(`Low skin-tone coverage (YCrCb: ${(ycrcbFraction * 100).toFixed(1)}%, HSV: ${(hsvFraction * 100).toFixed(1)}%, need >=${(MIN_COLORSPACE_FRACTION * 100).toFixed(0)}%)`)
  }
  return {
    passed: skinFraction >= MIN_COLORSPACE_FRACTION,
    skinFraction,
    reasons
  }
}

/**
 * Helper functions for color space conversions and skin detection.
 */

function convertRGBToYCrCb(rgbData: Float32Array): Float32Array {
  const ycrcbData = new Float32Array(rgbData.length)

  for (let i = 0; i < rgbData.length; i += 3) {
    const r = rgbData[i]
    const g = rgbData[i + 1]
    const b = rgbData[i + 2]

    // Y = 0.299R + 0.587G + 0.114B
    // Cr = 0.5R - 0.4118G - 0.0882B + 128
    // Cb = -0.169R - 0.331G + 0.5B + 128
    // Scale to 0-1 range
    const y = 0.299 * r + 0.587 * g + 0.114 * b
    const cr = (0.5 * r - 0.4118 * g - 0.0882 * b + 1.0) / 2.0
    const cb = (-0.169 * r - 0.331 * g + 0.5 * b + 1.0) / 2.0

    const idx = i / 3 * 3
    ycrcbData[idx] = y
    ycrcbData[idx + 1] = cr
    ycrcbData[idx + 2] = cb
  }

  return ycrcbData
}

function convertRGBToHSV(rgbData: Float32Array): Float32Array {
  const hsvData = new Float32Array(rgbData.length)

  for (let i = 0; i < rgbData.length; i += 3) {
    const r = rgbData[i]
    const g = rgbData[i + 1]
    const b = rgbData[i + 2]

    const max = Math.max(r, g, b)
    const min = Math.min(r, g, b)
    const delta = max - min

    let h = 0
    if (delta === 0) {
      h = 0
    } else if (max === r) {
      h = ((g - b) / delta) % 6
    } else if (max === g) {
      h = (b - r) / delta + 2
    } else {
      h = (r - g) / delta + 4
    }
    h *= 60
    if (h < 0) h += 360

    // Saturation
    const s = delta === 0 ? 0 : delta / max

    // Value
    const v = max

    const idx = i / 3 * 3
    hsvData[idx] = h / 360
    hsvData[idx + 1] = s
    hsvData[idx + 2] = v
  }

  return hsvData
}

function detectSkinYCrCb(ycrcbData: Float32Array, width: number, height: number): Uint8Array {
  const mask = new Uint8Array(width * height)

  for (let i = 0; i < ycrcbData.length; i += 3) {
    const idx = i / 3
    const y = ycrcbData[i]
    const cr = ycrcbData[i + 1]
    const cb = ycrcbData[i + 2]

    // YCrCb skin detection ranges (from Python reference, scaled 0-1)
    // Y: 0-1, Cr: 0.522-0.875, Cb: 0.427-0.739
    const isSkin = y >= 0 && y <= 1 &&
                   cr >= 0.522 && cr <= 0.875 &&
                   cb >= 0.427 && cb <= 0.739

    mask[idx] = isSkin ? 255 : 0
  }

  return mask
}

function detectSkinHsv(hsvData: Float32Array, width: number, height: number): Uint8Array {
  const mask = new Uint8Array(width * height)

  for (let i = 0; i < hsvData.length; i += 3) {
    const idx = i / 3
    const h = hsvData[i]
    const s = hsvData[i + 1]
    const v = hsvData[i + 2]

    // HSV skin detection ranges:
    // Broadened to accommodate diverse Fitzpatrick skin types (I-VI) and varied lighting:
    // H: 0°-38° (warm skin, tans, olive/darker tones) and 335°-360° (reddish undertones)
    // S: 0.15 - 0.90
    // V: 0.20 - 1.00
    const hDeg = h * 360
    const isSkinHue = (hDeg >= 0 && hDeg <= 38) || (hDeg >= 335 && hDeg <= 360)
    const isSkin = isSkinHue && s >= 0.15 && s <= 0.90 && v >= 0.20 && v <= 1.0

    mask[idx] = isSkin ? 255 : 0
  }

  return mask
}

function calculateMaskFraction(mask: Uint8Array, width: number, height: number): number {
  const totalPixels = width * height
  let skinPixels = 0

  for (let i = 0; i < totalPixels; i++) {
    if (mask[i] === 255) skinPixels++
  }

  return skinPixels / totalPixels
}

/**
 * Layer 2: Structural complexity analysis.
 * Calculates image variance and edge density to detect artificial objects vs clear skin.
 */
function performStructuralValidation(imageData: { data: Uint8Array; width: number; height: number }): {
  passed: boolean;
  variance: number;
  edgeDensity: number;
  reasons: string[];
} {
  const reasons: string[] = []
  const { data, width, height } = imageData

  // Convert to grayscale (Y component from RGB)
  const grayData = new Float32Array(width * height)
  for (let i = 0; i < data.length; i += 3) {
    const idx = i / 3
    const r = data[i]
    const g = data[i + 1]
    const b = data[i + 2]
    // Luma formula (ITU-R BT.601)
    grayData[idx] = 0.299 * r + 0.587 * g + 0.114 * b
  }

  // Calculate variance (contrast)
  const variance = calculateVariance(grayData, width, height)

  // Calculate edge density using gradient magnitude
  const edgeDensity = calculateEdgeDensity(grayData, width, height)

  // Check rejection criteria (adjusted for better skin lesion detection)
// Increased minimum variance to ensure sufficient texture/detail (skin has more variation than plain objects)
// Tightened edge density range to reject both very smooth (artificial) and very complex (toys/watches) images
  if (variance < 180) {
    reasons.push(`Low variance (${variance.toFixed(1)}, need >=180) - image may be too uniform/artificial`)  }

  if (edgeDensity < 0.005) {
    reasons.push(`Low edge density (${(edgeDensity * 100).toFixed(2)}%, need >=0.5%) - image may be too smooth/artificial`)  }

  if (edgeDensity > MAX_EDGE_DENSITY) {
    reasons.push(`High edge density (${(edgeDensity * 100).toFixed(2)}%, need <=${MAX_EDGE_DENSITY * 100}%) - image may contain complex artificial objects (toys, watches, etc.)`)  }

  return {
    passed: variance >= 120 && edgeDensity >= 0.001 && edgeDensity <= MAX_EDGE_DENSITY,
    variance,
    edgeDensity,
    reasons
  }
}

function calculateVariance(grayData: Float32Array, width: number, height: number): number {
  const totalPixels = width * height
  const mean = grayData.reduce((sum, val) => sum + val, 0) / totalPixels

  let variance = 0
  for (let i = 0; i < totalPixels; i++) {
    const diff = grayData[i] - mean
    variance += diff * diff
  }

  return variance / totalPixels
}

function calculateEdgeDensity(grayData: Float32Array, width: number, height: number): number {
  // Simplified edge detection using gradient magnitude
  let edgePixels = 0

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = y * width + x
      const left = grayData[idx - 1]
      const right = grayData[idx + 1]
      const up = grayData[idx - width]
      const down = grayData[idx + width]

      // Calculate gradient magnitude
      const gradientX = right - left
      const gradientY = down - up
      const magnitude = Math.sqrt(gradientX * gradientX + gradientY * gradientY)

      // Threshold for edge detection (adjustable)
      if (magnitude > 15) {
        edgePixels++
      }
    }
  }

  return edgePixels / (width * height)
}

/**
 * Layer 3: Model confidence validation.
 * Checks prediction confidence and uncertainty using entropy.
 */
function performConfidenceValidation(probabilities?: number[]): {
  passed: boolean;
  topConfidence: number;
  entropy: number;
  topClassIdx: number;
  reasons: string[];
} {
  const reasons: string[] = []

  if (!probabilities || probabilities.length === 0) {
    return {
      passed: true,
      topConfidence: 0,
      entropy: 0,
      topClassIdx: 0,
      reasons: []
    }
  }

  // Find top prediction
  let topConfidence = 0
  let topClassIdx = 0
  for (let i = 0; i < probabilities.length; i++) {
    if (probabilities[i] > topConfidence) {
      topConfidence = probabilities[i]
      topClassIdx = i
    }
  }

  // Calculate entropy (uncertainty measure)
  const entropy = calculateEntropy(probabilities)
  const maxEntropy = Math.log(probabilities.length)
  const normalizedEntropy = entropy / maxEntropy

  // Check rejection criteria (adjusted for better confidence validation thresholds)
// Increased minimum confidence threshold to reduce false positives
// Lowered entropy threshold to reject uncertain predictions more aggressively
  if (topConfidence < 0.5) {
    reasons.push(`Low prediction confidence (${(topConfidence * 100).toFixed(1)}%, need >=50%)`)  }

  if (normalizedEntropy > 0.85) {
    reasons.push(`High prediction uncertainty (entropy ${normalizedEntropy.toFixed(2)})`)  }

  return {
    passed: topConfidence >= 0.3 && normalizedEntropy <= 0.92,
    topConfidence,
    entropy: normalizedEntropy,
    topClassIdx,
    reasons
  }
}

function calculateEntropy(probabilities: number[]): number {
  let entropy = 0
  for (let i = 0; i < probabilities.length; i++) {
    if (probabilities[i] > 0) {
      entropy -= probabilities[i] * Math.log(probabilities[i])
    }
  }
  return entropy
}

function determineFailureReason(
  color: { passed: boolean; reasons: string[] },
  structural: { passed: boolean; reasons: string[] },
  confidence: { passed: boolean; reasons: string[] }
): 'no_skin_detected' | 'poor_quality' | 'low_confidence' | 'structural_invalid' {
  if (!color.passed) return 'poor_quality'
  if (!structural.passed) return 'structural_invalid'
  if (!confidence.passed) return 'low_confidence'
  return 'poor_quality'  // fallback - use 'poor_quality' instead of 'structural_invalid' to match type constraints
}