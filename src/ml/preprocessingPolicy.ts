export const IMAGENET_MEAN = [0.485, 0.456, 0.406] as const
export const IMAGENET_STD = [0.229, 0.224, 0.225] as const
export const MODEL_INPUT_SIZE = 224
export const MODEL_INPUT_LAYOUT = 'NHWC' as const

export function normalizePixel(pixelValue: number, channel: 0 | 1 | 2): number {
  const normalized = pixelValue / 255
  return (normalized - IMAGENET_MEAN[channel]) / IMAGENET_STD[channel]
}

export function createNormalizedTensor(
  rgbPixels: Uint8Array,
  width: number,
  height: number,
): Float32Array {
  if (rgbPixels.length !== width * height * 3) {
    throw new Error(`Expected ${width * height * 3} RGB values, received ${rgbPixels.length}`)
  }

  const tensor = new Float32Array(rgbPixels.length)
  for (let i = 0; i < rgbPixels.length; i += 3) {
    tensor[i] = normalizePixel(rgbPixels[i], 0)
    tensor[i + 1] = normalizePixel(rgbPixels[i + 1], 1)
    tensor[i + 2] = normalizePixel(rgbPixels[i + 2], 2)
  }
  return tensor
}
