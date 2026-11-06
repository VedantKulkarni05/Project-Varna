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

import { ColorConversionCodes, DataTypes, Mat, OpenCV } from 'react-native-fast-opencv'
import type { GatekeeperResult } from './types'
import {
  GATEKEEPER_POLICY,
  validateConfidence,
  validateSkinCoverageWithAgreement,
  validateStructuralMetrics,
} from './gatekeeperPolicy'

/**
 * Gatekeeper validation for skin lesion images.
 * Runs the two checks that can be evaluated before inference. Confidence and
 * entropy are evaluated after inference by validateModelConfidence().
 *
 * @param imageUri - Local file path to the image
 * @returns GatekeeperResult with validation result and diagnostic metrics
 */
export async function validateGatekeeper(imageUri: string): Promise<GatekeeperResult> {
  try {
    if (__DEV__) {
      console.log('[Gatekeeper] Starting validation for:', imageUri)
    }

    // Load and normalize image using OpenCV (standardized to 512x512)
    const imageData = await loadImageWithOpenCV(imageUri)
    if (__DEV__) {
      console.log('[Gatekeeper] Image loaded and normalized:', imageData.width, 'x', imageData.height)
    }

    // Step 2: Apply pre-inference validation.
    const colorResult = performColorSpaceValidation(imageData)
    const structuralResult = performStructuralValidation(imageData)
    // Confidence/entropy validation runs after model inference; see
    // validateModelConfidence(). These pre-inference checks prevent invalid
    // image inputs from reaching the model.
    const passed = colorResult.passed && structuralResult.passed

    if (__DEV__) {
      console.log('[Gatekeeper] Validation results:')
      console.log('  Color space passed:', colorResult.passed, 'skin fraction:', colorResult.skinFraction.toFixed(3), 'reasons:', colorResult.reasons)
      console.log('  Structural passed:', structuralResult.passed, 'variance:', structuralResult.variance.toFixed(1), 'edge density:', structuralResult.edgeDensity.toFixed(4), 'focal contrast:', structuralResult.focalContrast.toFixed(1), 'reasons:', structuralResult.reasons)
    }

    const result: GatekeeperResult = {
      passed,
      failureReason: passed ? undefined : determineFailureReason(colorResult, structuralResult),
      metrics: {
        skinFraction: colorResult.skinFraction,
        variance: structuralResult.variance,
        edgeDensity: structuralResult.edgeDensity,
        focalContrast: structuralResult.focalContrast,
        centerVariance: structuralResult.centerVariance,
        entropy: undefined
      }
    }

    if (!passed) {
      if (__DEV__) {
        console.log('[Gatekeeper] Image rejected:', result.failureReason)
      }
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

/** Validates model confidence after inference. */
export function validateModelConfidence(probabilities: readonly number[]) {
  return validateConfidence(probabilities)
}

function toFileUri(imageUri: string): string {
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(imageUri)) {
    return imageUri
  }
  return `file://${imageUri.startsWith('/') ? imageUri : `/${imageUri}`}`
}

/**
 * Load and downsample image from URI using OpenCV for standardized, reliable metric computation.
 *
 * @param imageUri - Local file path to the image
 * @returns Image data as Uint8Array with dimensions
 */
async function loadImageWithOpenCV(imageUri: string): Promise<{ data: Uint8Array; width: number; height: number }> {
  try {
    if (__DEV__) {
      console.log('[Gatekeeper] Loading image with OpenCV:', imageUri)
    }

    // Standardize resolution to 512x512 for consistent edge density and color analysis
    const ImageManipulator = await import('expo-image-manipulator')
    const fileUri = toFileUri(imageUri)
    const standardizedAsset = await ImageManipulator.manipulateAsync(
      fileUri,
      [{ resize: { width: 512, height: 512 } }],
      { compress: 0.9, format: 'png' as import('expo-image-manipulator').SaveFormat, base64: true }
    )

    if (!standardizedAsset.base64) {
      throw new Error('Image manipulation failed to produce base64 string')
    }

    const image = Mat.createFromBase64(standardizedAsset.base64)

    // Validate that image was loaded successfully
    if (!image || typeof image !== 'object' || !('cols' in image) || !('rows' in image) || image.cols === 0 || image.rows === 0) {
      throw new Error(`Failed to decode image with OpenCV. Cols: ${image?.cols}, Rows: ${image?.rows}`)
    }

    const width = image.cols
    const height = image.rows

    // Convert to RGB format (OpenCV uses BGR by default)
    const rgbImage = Mat.create(height, width, DataTypes.CV_8UC3)
    OpenCV.cvtColor(image, rgbImage, ColorConversionCodes.COLOR_BGR2RGB)

    // Extract pixel data as Uint8Array
    const data = rgbImage.toBuffer('uint8').buffer

    // Cleanup
    image.release()
    rgbImage.release()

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

  // Small signals must be confirmed by both detectors. This prevents a warm
  // metallic/plastic object from passing due to one permissive colour range.
  const ycrcbFraction = calculateMaskFraction(skinMaskYCrCb, width, height)
  const hsvFraction = calculateMaskFraction(skinMaskHsv, width, height)
  const agreedFraction = calculateMaskAgreementFraction(skinMaskYCrCb, skinMaskHsv, width, height)
  const coverage = validateSkinCoverageWithAgreement(ycrcbFraction, hsvFraction, agreedFraction)
  return {
    passed: coverage.passed,
    skinFraction: coverage.skinFraction,
    reasons: coverage.reasons,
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

function calculateMaskAgreementFraction(first: Uint8Array, second: Uint8Array, width: number, height: number): number {
  let matchingSkinPixels = 0
  for (let index = 0; index < width * height; index += 1) {
    if (first[index] === 255 && second[index] === 255) matchingSkinPixels += 1
  }
  return matchingSkinPixels / (width * height)
}

/**
 * Layer 2: Structural complexity analysis.
 * Calculates image variance, edge density, and focal contrast to detect artificial objects vs clear skin.
 */
function performStructuralValidation(imageData: { data: Uint8Array; width: number; height: number }): {
  passed: boolean;
  variance: number;
  edgeDensity: number;
  focalContrast: number;
  centerVariance: number;
  reasons: string[];
} {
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

  // Use OpenCV Canny, matching the Python reference implementation.
  const edgeDensity = calculateCannyEdgeDensity(data, width, height)

  // Calculate focal contrast between central ROI and peripheral surrounding skin
  const { contrastDelta, centerVariance } = calculateFocalContrast(grayData, width, height)

  const structuralValidation = validateStructuralMetrics(
    variance,
    edgeDensity,
    contrastDelta,
    centerVariance,
  )

  return {
    passed: structuralValidation.passed,
    variance,
    edgeDensity,
    focalContrast: contrastDelta,
    centerVariance,
    reasons: structuralValidation.reasons,
  }
}

/**
 * Calculates focal contrast: the luminance difference between the central ROI
 * (where a lesion is framed) and the peripheral surrounding skin annulus.
 * Also returns the central ROI's internal variance to detect large lesions.
 */
function calculateFocalContrast(
  grayData: Float32Array,
  width: number,
  height: number,
): { contrastDelta: number; centerVariance: number } {
  const centerX = width / 2
  const centerY = height / 2
  const rCenterSq = (0.35 * width) * (0.35 * width)
  const rPeriInSq = (0.60 * width) * (0.60 * width)
  const rPeriOutSq = (0.90 * width) * (0.90 * width)

  let centerSum = 0
  let centerCount = 0
  let periSum = 0
  let periCount = 0

  for (let y = 0; y < height; y++) {
    const dy = y - centerY
    const dySq = dy * dy
    const rowOffset = y * width
    for (let x = 0; x < width; x++) {
      const dx = x - centerX
      const distSq = dx * dx + dySq
      const val = grayData[rowOffset + x]

      if (distSq <= rCenterSq) {
        centerSum += val
        centerCount++
      } else if (distSq >= rPeriInSq && distSq <= rPeriOutSq) {
        periSum += val
        periCount++
      }
    }
  }

  const centerMean = centerCount > 0 ? centerSum / centerCount : 0
  const periMean = periCount > 0 ? periSum / periCount : 0
  const contrastDelta = Math.abs(centerMean - periMean)

  let centerVarSum = 0
  for (let y = 0; y < height; y++) {
    const dy = y - centerY
    const dySq = dy * dy
    const rowOffset = y * width
    for (let x = 0; x < width; x++) {
      const dx = x - centerX
      const distSq = dx * dx + dySq
      if (distSq <= rCenterSq) {
        const diff = grayData[rowOffset + x] - centerMean
        centerVarSum += diff * diff
      }
    }
  }
  const centerVariance = centerCount > 0 ? centerVarSum / centerCount : 0

  return { contrastDelta, centerVariance }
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

function calculateCannyEdgeDensity(rgbData: Uint8Array, width: number, height: number): number {
  const rgbImage = Mat.createFromBuffer('uint8', height, width, 3, rgbData)
  const grayscaleImage = Mat.create(height, width, DataTypes.CV_8UC1)
  const edgesImage = Mat.create(height, width, DataTypes.CV_8UC1)

  try {
    OpenCV.cvtColor(rgbImage, grayscaleImage, ColorConversionCodes.COLOR_RGB2GRAY)
    OpenCV.Canny(
      grayscaleImage,
      edgesImage,
      GATEKEEPER_POLICY.cannyThreshold1,
      GATEKEEPER_POLICY.cannyThreshold2,
    )
    const edges = edgesImage.toBuffer('uint8').buffer
    let edgePixels = 0
    for (const value of edges) {
      if (value !== 0) edgePixels += 1
    }
    return edgePixels / (width * height)
  } finally {
    rgbImage.release()
    grayscaleImage.release()
    edgesImage.release()
  }
}

/**
 * Layer 3: Model confidence validation.
 * Checks prediction confidence and uncertainty using entropy.
 */
function determineFailureReason(
  color: { passed: boolean; reasons: string[] },
  structural: { passed: boolean; reasons: string[] },
): 'no_skin_detected' | 'poor_quality' | 'low_confidence' | 'structural_invalid' {
  if (!color.passed) return 'no_skin_detected'
  if (!structural.passed) return 'structural_invalid'
  return 'poor_quality'
}
