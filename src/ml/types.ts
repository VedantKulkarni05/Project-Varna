/**
 * ML Pipeline Type Definitions
 *
 * This file defines all TypeScript interfaces used throughout the ML inference pipeline.
 * Think of these as "contracts" that ensure data flowing through the system has the right shape.
 */

/**
 * The 8 skin lesion classes our model can identify.
 * These match the training labels from HAM10000/ISIC datasets.
 */
export type LesionClass =
  | 'Melanoma'                  // Malignant (index 0)
  | 'Basal Cell Carcinoma'      // Malignant (index 1)
  | 'Squamous Cell Carcinoma'   // Malignant (index 2)
  | 'Actinic Keratosis'         // Malignant (index 3)
  | 'Melanocytic Nevi'          // Benign (index 4)
  | 'Benign Keratosis'          // Benign (index 5)
  | 'Dermatofibroma'            // Benign (index 6)
  | 'Vascular Lesion'           // Benign (index 7)

/**
 * Risk assessment categories based on clinical threshold evaluation.
 */
export type RiskLevel = 'low' | 'high' | 'uncertain'

/**
 * Raw output from the TensorFlow Lite model.
 * The model returns 8 numbers (logits) before softmax normalization.
 */
export interface ModelOutput {
  /** Raw unnormalized scores from the final layer (before softmax) */
  logits: number[]

  /** Normalized probabilities after softmax (sum to 1.0) */
  probabilities: number[]

  /** The class with the highest probability */
  topClass: LesionClass

  /** The probability of the top class (0.0 to 1.0) */
  topConfidence: number

  /**
   * Aggregated malignancy risk: sum of probabilities for indices 0-3
   * (Melanoma + BCC + SCC + AK)
   */
  malignantProbability: number
}

/**
 * Result from the Gatekeeper validation layer.
 * The gatekeeper checks if the image is actually a valid skin lesion photo
 * before we waste compute time on inference.
 */
export interface GatekeeperResult {
  /** Whether the image passed all gatekeeper checks */
  passed: boolean

  /** If failed, which layer rejected it */
  failureReason?: 'no_skin_detected' | 'poor_quality' | 'low_confidence' | 'structural_invalid'

  /** Detailed metrics from the gatekeeper checks */
  metrics?: {
    skinFraction: number      // Percentage of pixels classified as skin (YCrCb + HSV)
    variance: number          // Image variance (blur detection)
    edgeDensity: number       // Canny edge density (structural complexity)
    focalContrast?: number    // Contrast delta between central ROI and surrounding skin
    centerVariance?: number   // Variance of the central ROI
    entropy?: number          // Shannon entropy (confidence check)
  }
}

/**
 * Final risk assessment after evaluating the model output against clinical thresholds.
 */
export interface RiskAssessment {
  /** Clinical risk category */
  riskLevel: RiskLevel

  /** Human-readable explanation of the risk level */
  message: string

  /** Whether the user should consult a dermatologist */
  recommendConsultation: boolean
}

/**
 * Complete result from the full ML pipeline (end-to-end).
 * This is what gets returned to the UI after:
 * Camera → Gatekeeper → Preprocessing → Inference → Risk Assessment
 */
export interface SkinAssessmentResult {
  /** Whether the assessment was successful */
  success: boolean

  /** If failed, error message for the user */
  error?: string

  /** Gatekeeper validation result */
  gatekeeper: GatekeeperResult

  /** Model inference output (only if gatekeeper passed) */
  modelOutput?: ModelOutput

  /** Risk assessment (only if inference succeeded) */
  riskAssessment?: RiskAssessment

  /** Processing time in milliseconds (for performance monitoring) */
  processingTimeMs?: number
}

/**
 * Model metadata loaded from model_manifest.json.
 * This tells us how to interpret the model's inputs and outputs.
 */
export interface ModelManifest {
  model_file: string
  input_shape: [number, number, number, number]  // [batch, height, width, channels]
  input_layout: 'NHWC' | 'NCHW'
  input_dtype: 'float32' | 'uint8'
  output_shape: [number, number]  // [batch, num_classes]
  output_name: string
  labels: LesionClass[]
  malignant_indices: number[]
  clinical_threshold: number
}
