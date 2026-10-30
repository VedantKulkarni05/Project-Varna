import type { ModelManifest } from './types'

export function validateModelOutput(
  logits: readonly number[],
  manifest: ModelManifest,
): void {
  const expectedCount = manifest.output_shape[1]
  if (logits.length !== expectedCount) {
    throw new Error(`Model returned ${logits.length} logits; expected ${expectedCount}`)
  }
  if (logits.some((value) => !Number.isFinite(value))) {
    throw new Error('Model returned a non-finite logit')
  }
  if (manifest.labels.length !== expectedCount) {
    throw new Error(`Manifest has ${manifest.labels.length} labels; expected ${expectedCount}`)
  }
  if (manifest.malignant_indices.some((index) => index < 0 || index >= expectedCount)) {
    throw new Error('Manifest contains an out-of-range malignant class index')
  }
}
