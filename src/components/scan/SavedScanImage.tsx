import { getScanPhotoUris, type ScanPhotoSize } from '@/src/storage/photos/scanPhotoUris'
import type { ScanRecord } from '@/src/storage/types'
import { Ionicons } from '@expo/vector-icons'
import { documentDirectory } from 'expo-file-system/legacy'
import { Image } from 'expo-image'
import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

interface Props {
  scan: ScanRecord
  size?: ScanPhotoSize
  className: string
}

function ImageWithFallback({ uris }: { uris: string[] }) {
  const [index, setIndex] = useState(0)
  const uri = uris[index]
  if (!uri) {
    return (
      <View className="flex-1 items-center justify-center bg-surface-alt" accessibilityLabel="Scan image unavailable">
        <Ionicons name="image-outline" size={20} color="rgba(25,28,29,0.35)" />
      </View>
    )
  }
  return (
    <Image
      key={uri}
      source={{ uri }}
      style={StyleSheet.absoluteFill}
      contentFit="cover"
      cachePolicy="none"
      onError={() => setIndex((current) => current === index ? index + 1 : current)}
    />
  )
}

export default function SavedScanImage({ scan, size = 'full', className }: Props) {
  const uris = getScanPhotoUris(documentDirectory, scan, size)
  return (
    <View className={className}>
      <ImageWithFallback key={scan.id + uris.join('|')} uris={uris} />
    </View>
  )
}
