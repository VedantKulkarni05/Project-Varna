/**
 * Image Preprocessing Pipeline
 *
 * Converts raw camera images into the exact tensor format expected by projectVarnaNet_float32.tflite.
 * The model was trained with ImageNet normalization, so we must apply the same preprocessing.
 */

import { Image } from 'react-native'
import { ColorConversionCodes, DataTypes, OpenCV } from 'react-native-fast-opencv'

/**
 * ImageNet normalization constants.
 * These are standard values used when training models on ImageNet.
 * Our model's backbone (MobileNetV3) was pretrained on ImageNet, so we use the same values.
 */
const IMAGENET_MEAN = [0.485, 0.456, 0.406] // RGB mean values
const IMAGENET_STD = [0.229, 0.224, 0.225]  // RGB standard deviation values

/**
 * Target dimensions for the model input.
 * projectVarnaNet_float32.tflite expects 224×224×3 RGB images.
 */
export const MODEL_INPUT_SIZE = 224

/**
 * Loads an image from a URI and resizes it to the target dimensions.
 *
 * @param imageUri - Local file path (e.g., 'file:///data/user/0/.../photo.jpg')
 * @returns Promise resolving to image width and height (for validation)
 */
export async function loadImage(imageUri: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    Image.getSize(
      imageUri,
      (width, height) => resolve({ width, height }),
      (error) => reject(new Error(`Failed to load image: ${error.message}`))
    )
  })
}

/**
 * Converts an image URI to a normalized Float32 tensor ready for TensorFlow Lite.
 *
 * Pipeline:
 * 1. Load image from URI
 * 2. Resize to 224×224 (using react-native-fast-opencv)
 * 3. Extract RGB pixel values (0-255 range)
 * 4. Normalize to [0, 1] by dividing by 255
 * 5. Apply ImageNet normalization: (pixel - mean) / std
 * 6. Flatten into Float32Array in NHWC format: [1, 224, 224, 3]
 *
 * @param imageUri - Path to the image file
 * @returns Float32Array of shape [1, 224, 224, 3] (150,528 elements)
 */
export async function preprocessImage(imageUri: string): Promise<Float32Array> {
  try {
    const normalizedImageUri = toFileUri(imageUri)
    console.log('[Preprocessing] Loading and processing image:', normalizedImageUri)

    // Step 1: Load image and get dimensions
    const imageInfo = await loadImage(normalizedImageUri)
    console.log('[Preprocessing] Original image size:', imageInfo.width, 'x', imageInfo.height)

    // Step 2: Load image pixels using OpenCV
    const { data: rgbPixels, width, height } = await loadImagePixels(normalizedImageUri, MODEL_INPUT_SIZE)
    console.log('[Preprocessing] Loaded and resized image pixels')

    // Step 3-5: Apply normalization and create tensor
    const tensor = createNormalizedTensor(rgbPixels, width, height)
    console.log('[Preprocessing] Created normalized tensor')

    return tensor
  } catch (error) {
    console.error('[Preprocessing] Failed to process image:', error)
    throw new Error(`Image preprocessing failed: ${error instanceof Error ? error.message : 'Unknown error'}`)
  }
}

function toFileUri(imageUri: string): string {
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(imageUri)) {
    return imageUri
  }

  return `file://${imageUri.startsWith('/') ? imageUri : `/${imageUri}`}`
}

/**
 * Load image pixels and resize to target size.
 *
 * @param imageUri - Path to the image file
 * @param targetSize - Target width/height for both dimensions
 * @returns RGB pixel data as Uint8Array
 */
async function loadImagePixels(imageUri: string, targetSize: number): Promise<{ data: Uint8Array; width: number; height: number }> {
  try {
    console.log('[Preprocessing] Loading image pixels')

    const ImageManipulator = await import('expo-image-manipulator')
    const resizedAsset = await ImageManipulator.manipulateAsync(
      imageUri,
      [{ resize: { width: targetSize, height: targetSize } }],
      { compress: 1, format: 'png' as import('expo-image-manipulator').SaveFormat, base64: true }
    )

    if (!resizedAsset.base64) {
      throw new Error('Image manipulation did not return base64 data')
    }

    const OpenCVAny = OpenCV as any
    const image = OpenCVAny.Mat.createFromBase64(resizedAsset.base64)
    const rgbImage = OpenCVAny.Mat.create(targetSize, targetSize, DataTypes.CV_8UC3)
    OpenCVAny.cvtColor(image, rgbImage, ColorConversionCodes.COLOR_BGR2RGB)
    const data = rgbImage.toBuffer('uint8').buffer

    await OpenCVAny.delete(image)
    await OpenCVAny.delete(rgbImage)

    return { data, width: targetSize, height: targetSize }
  } catch (error) {
    console.error('[Preprocessing] OpenCV processing failed:', error)
    throw new Error(`Failed to process image with OpenCV: ${error instanceof Error ? error.message : 'Unknown error'}`)
  }
}
/**
 * @param rgbPixels - RGB pixel data as Uint8Array
 * @param width - Image width
 * @param height - Image height
 * @returns Float32Array tensor in NHWC format: [1, 224, 224, 3]
 */
function createNormalizedTensor(rgbPixels: Uint8Array, width: number, height: number): Float32Array {
  const tensorSize = 1 * width * height * 3
  const tensor = new Float32Array(tensorSize)

  console.log('[Preprocessing] Creating tensor with', tensorSize, 'elements')

  // Process each pixel and apply normalization
  for (let i = 0; i < rgbPixels.length; i += 3) {
    const r = rgbPixels[i] // Red
    const g = rgbPixels[i + 1] // Green
    const b = rgbPixels[i + 2] // Blue

    const normalizedR = normalizePixel(r, 0)
    const normalizedG = normalizePixel(g, 1)
    const normalizedB = normalizePixel(b, 2)

    // NHWC layout stores RGB channels next to each other for each pixel.
    tensor[i] = normalizedR
    tensor[i + 1] = normalizedG
    tensor[i + 2] = normalizedB
  }

  return tensor
}

/**
 * Applies ImageNet normalization to a single pixel value.
 *
 * Formula: (pixel / 255 - mean) / std
 *
 * @param pixelValue - Raw RGB value (0-255)
 * @param channel - RGB channel index (0=R, 1=G, 2=B)
 * @returns Normalized float value
 */
export function normalizePixel(pixelValue: number, channel: 0 | 1 | 2): number {
  const normalized = pixelValue / 255.0
  return (normalized - IMAGENET_MEAN[channel]) / IMAGENET_STD[channel]
}

/**
 * Converts a Float32 tensor back to displayable RGB values (for debugging).
 * Reverses the ImageNet normalization.
 *
 * @param normalizedValue - Normalized pixel value from tensor
 * @param channel - RGB channel index (0=R, 1=G, 2=B)
 * @returns RGB value (0-255)
 */
export function denormalizePixel(normalizedValue: number, channel: 0 | 1 | 2): number {
  const unnormalized = normalizedValue * IMAGENET_STD[channel] + IMAGENET_MEAN[channel]
  return Math.round(unnormalized * 255)
}
