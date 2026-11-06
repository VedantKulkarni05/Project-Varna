/**
 * TensorFlow Lite Inference Engine
 *
 * Loads the ProjectVarnaNet model and runs on-device inference.
 * Uses react-native-fast-tflite for high-performance native execution via JSI.
 */

// Import the actual module and extract the TensorflowModel class
import type { TensorflowModel } from 'react-native-fast-tflite'
import { loadTensorflowModel } from 'react-native-fast-tflite'
import { Asset } from 'expo-asset'
import manifestData from '../../assets/models/model_manifest.json'
import modelAsset from '../../assets/models/projectVarnaNet_float32.tflite'
import { validateModelOutput } from './modelContract'
import type { LesionClass, ModelManifest, ModelOutput } from './types'

/**
 * Cached model instance to avoid reloading on every inference.
 * The model is ~20MB, so we only want to load it once.
 */
let modelInstance: TensorflowModel | null = null

/**
 * Type-safe model manifest loaded from JSON.
 * We need to cast carefully since the JSON structure might not exactly match our interface
 */
const manifest = manifestData as unknown as ModelManifest

/**
 * Loads the ProjectVarnaNet TensorFlow Lite model from app assets.
 * This only happens once - subsequent calls return the cached instance.
 *
 * @returns Promise resolving to the loaded model
 * @throws Error if model fails to load
 */
export async function loadModel(): Promise<TensorflowModel> {
  if (modelInstance) {
    return modelInstance
  }

  try {
    if (__DEV__) {
      console.log('[Inference] Loading model:', manifest.model_file)
    }

    // In production release APKs, resolve modelAsset via expo-asset to ensure a valid file URI
    let modelSource: { url: string } | number = modelAsset
    try {
      const [asset] = await Asset.loadAsync(modelAsset)
      const resolvedUri = asset.localUri ?? asset.uri
      if (resolvedUri) {
        modelSource = { url: resolvedUri }
      }
    } catch (assetErr) {
      if (__DEV__) {
        console.warn('[Inference] Asset.loadAsync fallback to modelAsset:', assetErr)
      }
    }

    try {
      modelInstance = await loadTensorflowModel(modelSource, [])
    } catch (primaryErr) {
      if (modelSource !== modelAsset) {
        if (__DEV__) {
          console.warn('[Inference] loadTensorflowModel with url failed, trying modelAsset fallback:', primaryErr)
        }
        modelInstance = await loadTensorflowModel(modelAsset, [])
      } else {
        throw primaryErr
      }
    }

    if (__DEV__) {
      console.log('[Inference] Model loaded successfully')
      console.log('[Inference] Input shape:', manifest.input_shape)
      console.log('[Inference] Output shape:', manifest.output_shape)
    }

    return modelInstance
  } catch (error) {
    console.error('[Inference] Failed to load model:', error)
    throw new Error(`Model loading failed: ${error instanceof Error ? error.message : 'Unknown error'}`)
  }
}

/**
 * Applies softmax function to convert logits to probabilities.
 * Softmax formula: exp(x_i) / sum(exp(x_j)) for all j
 *
 * Why softmax? The model outputs raw "logits" (unnormalized scores).
 * Softmax converts them to probabilities that sum to 1.0.
 *
 * @param logits - Raw output scores from the model
 * @returns Normalized probabilities (sum = 1.0)
 */
function softmax(logits: number[]): number[] {
  const maxLogit = Math.max(...logits)

  // Subtract max for numerical stability (prevents overflow)
  const exps = logits.map(x => Math.exp(x - maxLogit))
  const sumExps = exps.reduce((a, b) => a + b, 0)

  return exps.map(exp => exp / sumExps)
}

/**
 * Runs inference on a preprocessed image tensor.
 *
 * Pipeline:
 * 1. Pass Float32Array tensor to TFLite model
 * 2. Model returns 8 logits (raw scores)
 * 3. Apply softmax to get probabilities
 * 4. Find top class and confidence
 * 5. Calculate malignant probability (sum of classes 0-3)
 *
 * @param inputTensor - Preprocessed image as Float32Array [1, 224, 224, 3]
 * @returns ModelOutput with probabilities and predictions
 * @throws Error if inference fails
 */
export async function runInference(inputTensor: Float32Array): Promise<ModelOutput> {
  try {
    // Ensure model is loaded
    const model = await loadModel()

    if (__DEV__) {
      console.log('[Inference] Running inference...')
    }
    const startTime = Date.now()

    // Run inference - returns Promise<ArrayBuffer[]>
    const inputBuffer = new ArrayBuffer(inputTensor.byteLength)
    new Uint8Array(inputBuffer).set(
      new Uint8Array(inputTensor.buffer, inputTensor.byteOffset, inputTensor.byteLength)
    )
    const outputBuffers = await model.run([inputBuffer])

    const inferenceTime = Date.now() - startTime
    if (__DEV__) {
      console.log(`[Inference] Completed in ${inferenceTime}ms`)
    }

    // Convert output buffers to array of logits (assuming Float32Array)
    if (outputBuffers.length === 0) {
      throw new Error('No output buffers returned from model')
    }

    // Get the first output buffer and convert to Float32Array
    const outputBuffer = outputBuffers[0]
    const logitsArray = new Float32Array(outputBuffer)
    const logits = Array.from(logitsArray)
    validateModelOutput(logits, manifest)

    if (__DEV__) {
      console.log('[Inference] Raw logits:', logits.map(x => x.toFixed(3)))
    }

    // Apply softmax to get probabilities
    const probabilities = softmax(logits)
    const probabilityTotal = probabilities.reduce((sum, probability) => sum + probability, 0)
    if (!probabilities.every(Number.isFinite) || Math.abs(probabilityTotal - 1) > 0.0001) {
      throw new Error('Model probabilities are invalid')
    }
    if (__DEV__) {
      console.log('[Inference] Probabilities:', probabilities.map(x => (x * 100).toFixed(2) + '%'))
    }

    // Find top prediction
    const topIndex = probabilities.indexOf(Math.max(...probabilities))
    const topClass = manifest.labels[topIndex] as LesionClass
    const topConfidence = probabilities[topIndex]

    // Calculate malignant probability (sum of indices 0, 1, 2, 3)
    const malignantProbability = manifest.malignant_indices.reduce(
      (sum, idx) => sum + probabilities[idx],
      0
    )

    if (__DEV__) {
      console.log('[Inference] Top prediction:', topClass, `(${(topConfidence * 100).toFixed(1)}%)`)
      console.log('[Inference] Malignant risk:', `${(malignantProbability * 100).toFixed(1)}%`)
    }

    return {
      logits,
      probabilities,
      topClass,
      topConfidence,
      malignantProbability
    }
  } catch (error) {
    console.error('[Inference] Inference failed:', error)
    throw new Error(`Inference failed: ${error instanceof Error ? error.message : 'Unknown error'}`)
  }
}

/**
 * Unloads the model from memory.
 * Call this when the app is being closed or the model is no longer needed.
 */
export function unloadModel(): void {
  if (modelInstance) {
    if (__DEV__) {
      console.log('[Inference] Unloading model')
    }
    modelInstance = null
  }
}

/**
 * Gets the clinical threshold for malignancy from the manifest.
 * This is the probability cutoff (0.2550 = 25.5%) used to classify high vs low risk.
 *
 * @returns Clinical threshold value
 */
export function getClinicalThreshold(): number {
  return manifest.clinical_threshold
}

export interface InferenceStressResult {
  iterations: number
  totalMs: number
  averageMs: number
  heapUsedBefore?: number
  heapUsedAfter?: number
}

export async function runInferenceStressTest(
  inputTensor: Float32Array,
  iterations = 20,
): Promise<InferenceStressResult> {
  if (!Number.isInteger(iterations) || iterations < 1) {
    throw new Error('Stress-test iterations must be a positive integer')
  }

  const heapBefore = getHeapUsed()
  const start = Date.now()
  for (let iteration = 0; iteration < iterations; iteration += 1) {
    await runInference(inputTensor)
  }
  const totalMs = Date.now() - start

  return {
    iterations,
    totalMs,
    averageMs: totalMs / iterations,
    ...(heapBefore === undefined ? {} : { heapUsedBefore: heapBefore }),
    ...(getHeapUsed() === undefined ? {} : { heapUsedAfter: getHeapUsed() }),
  }
}

function getHeapUsed(): number | undefined {
  const memory = (globalThis as { performance?: { memory?: { usedJSHeapSize: number } } }).performance?.memory
  return memory?.usedJSHeapSize
}
