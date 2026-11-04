import { Image } from 'react-native'

const MIN_SOURCE_DIMENSION = 224
const MAX_SOURCE_ASPECT_RATIO = 3

/**
 * Produces the square image represented by the camera guide.
 *
 * The guide is centered and square, so the center square of the captured
 * frame is the closest stable mapping across portrait and landscape cameras.
 */
export async function cropToScanGuide(imageUri: string): Promise<string> {
  const normalizedUri = toFileUri(imageUri)
  const { width, height } = await getImageSize(normalizedUri)

  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width < MIN_SOURCE_DIMENSION ||
    height < MIN_SOURCE_DIMENSION
  ) {
    throw new Error('Image is too small. Please capture a clearer, closer image.')
  }

  const aspectRatio = Math.max(width, height) / Math.min(width, height)
  if (aspectRatio > MAX_SOURCE_ASPECT_RATIO) {
    throw new Error('Image framing is too wide. Please keep the lesion inside the square guide.')
  }

  const cropSize = Math.min(width, height)
  const originX = Math.floor((width - cropSize) / 2)
  const originY = Math.floor((height - cropSize) / 2)
  const ImageManipulator = await import('expo-image-manipulator')
  const result = await ImageManipulator.manipulateAsync(
    normalizedUri,
    [{
      crop: {
        originX,
        originY,
        width: cropSize,
        height: cropSize,
      },
    }],
    {
      compress: 1,
      format: ImageManipulator.SaveFormat.JPEG,
    },
  )

  if (!result.uri) {
    throw new Error('The scan crop could not be created. Please retake the image.')
  }

  return result.uri
}

function toFileUri(imageUri: string): string {
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(imageUri)) {
    return imageUri
  }

  return `file://${imageUri.startsWith('/') ? imageUri : `/${imageUri}`}`
}

function getImageSize(imageUri: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    Image.getSize(
      imageUri,
      (width, height) => resolve({ width, height }),
      error => reject(new Error(`Unable to read captured image: ${error.message}`)),
    )
  })
}
