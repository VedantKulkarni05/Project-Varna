import FindDermatologistView from '@/src/features/dermatologist/components/FindDermatologistView'
import * as Haptics from 'expo-haptics'
import * as Linking from 'expo-linking'
import { useRouter } from 'expo-router'
import React from 'react'
import { Alert, Keyboard, Platform } from 'react-native'

export default function FindDermatologistScreen() {
  const router = useRouter()

  const openMapsSearch = async (specialty: string, location?: string) => {
    Keyboard.dismiss()
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {
      // A device without haptic support can still open Maps.
    })
    const targetQuery = location?.trim()
      ? `${specialty} in ${location.trim()}`
      : `${specialty} near me`
    const encoded = encodeURIComponent(targetQuery)
    const nativeUrl = Platform.select({
      android: `geo:0,0?q=${encoded}`,
      ios: `maps://?q=${encoded}`,
      default: `https://www.google.com/maps/search/${encoded}`,
    })
    const webFallbackUrl = `https://www.google.com/maps/search/${encoded}`

    try {
      if (await Linking.canOpenURL(nativeUrl)) {
        await Linking.openURL(nativeUrl)
        return
      }
    } catch {
      // Fall back to the browser when the native maps app is unavailable.
    }

    try {
      await Linking.openURL(webFallbackUrl)
    } catch {
      Alert.alert('Map Search', `Could not open maps. Search online for:\n${targetQuery}`)
    }
  }

  const openDirectory = async (url: string) => {
    try {
      if (await Linking.canOpenURL(url)) {
        await Linking.openURL(url)
      } else {
        Alert.alert('External Link', `Visit the directory at:\n${url}`)
      }
    } catch {
      Alert.alert('External Link', `Visit the directory at:\n${url}`)
    }
  }

  return (
    <FindDermatologistView
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
      onMapsSearch={openMapsSearch}
      onOpenDirectory={openDirectory}
    />
  )
}
