/**
 * Scan Screen
 *
 * Rebuilt to match Skin Scan.png accurately:
 * - Camera viewfinder with teal targeting reticles.
 * - "Scan Now" button (dark).
 * - "Upload from Gallery" button (cyan).
 * - Dermatologist Tip card at the bottom.
 * - Result display after processing using dedicated Result screens.
 */

import type { SkinAssessmentResult } from '@/src/ml'
import { runSkinAssessment } from '@/src/ml'
import { cropToScanGuide } from '@/src/ml/scanImage'
import { saveScanResult } from '@/src/storage'
import { useSession } from '@/src/context/SessionContext'
import { COLORS } from '@/styles/theme'
import { Ionicons } from '@expo/vector-icons'
import { useIsFocused } from '@react-navigation/native'
import * as Haptics from 'expo-haptics'
import * as ImagePicker from 'expo-image-picker'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useSQLiteContext } from 'expo-sqlite'
import React, { useCallback, useRef, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  Camera,
  useCameraDevice,
  useCameraPermission,
  usePhotoOutput,
} from 'react-native-vision-camera'
import UrgentResult from './UrgentResult'

const { width: SCREEN_WIDTH } = Dimensions.get('window')
const FRAME_SIZE = Math.min(SCREEN_WIDTH * 0.75, 300)

// ─── Component ────────────────────────────────────────────────────────────────

export default function ScanScreen() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const isFocused = useIsFocused()
  const { activeOwnerId } = useSession()
  const { bodySite, symptomNotes } = useLocalSearchParams<{
    bodySite?: string
    symptomNotes?: string
  }>()

  const [result, setResult] = useState<SkinAssessmentResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [zoom, setZoom] = useState(1.0)
  const [isTorchOn, setIsTorchOn] = useState(false)

  const isSavingRef = useRef(false)
  const capturedTempUri = useRef<string | null>(null)
  const db = useSQLiteContext()
  const device = useCameraDevice('back')
  const { hasPermission, requestPermission } = useCameraPermission()
  const photoOutput = usePhotoOutput()

  // ─── Assessment Logic ───────────────────────────────────────────────────────

  const performAssessment = async (filePath: string) => {
    try {
      setIsLoading(true); setError(null);
      const scanImageUri = await cropToScanGuide(filePath)
      capturedTempUri.current = scanImageUri
      const assessment = await runSkinAssessment(scanImageUri)
      setResult(assessment)
    } catch (assessmentError) {
      console.error('[Scan] Failed to prepare or analyze image:', assessmentError)
      setError(assessmentError instanceof Error ? assessmentError.message : 'Failed to analyze')
      capturedTempUri.current = null
    } finally {
      setIsLoading(false)
    }
  }

  const handleCapture = async () => {
    if (!photoOutput) { setError('Camera not ready'); return }
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
    const photoFile = await photoOutput.capturePhotoToFile({}, {})
    await performAssessment(photoFile.filePath)
  }

  const handleGalleryUpload = async () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync()
    if (status !== 'granted') { Alert.alert('Permission Required'); return }
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 1
    })
    if (picked.canceled || !picked.assets) return
    await performAssessment(picked.assets[0].uri)
  }

  const handleZoomChange = (targetZoom: number) => {
    if (zoom !== targetZoom) {
      void Haptics.selectionAsync()
      setZoom(targetZoom)
    }
  }

  const handleToggleTorch = () => {
    void Haptics.selectionAsync()
    setIsTorchOn(t => !t)
  }

  // ─── Save Flow ──────────────────────────────────────────────────────────────

  const handleSaveToHistory = useCallback(async () => {
    if (isSavingRef.current || !result || !capturedTempUri.current) {
      if (!result || !capturedTempUri.current) {
        Alert.alert('Unable to save scan', 'Please retake the photo and try again.')
      }
      return
    }

    try {
      isSavingRef.current = true
      setIsSaving(true)
      await saveScanResult(db, capturedTempUri.current, result, {
        ownerId: activeOwnerId,
        bodySite: bodySite || null,
        symptomNotes: symptomNotes || null,
      })
      capturedTempUri.current = null
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      router.push('/(tabs)/history')
    } catch (saveError) {
      console.error('[Scan] Failed to save scan:', saveError)
      Alert.alert('Unable to save scan', 'Your scan was not saved. Please try again.')
    } finally {
      isSavingRef.current = false
      setIsSaving(false)
    }
  }, [db, result, router, activeOwnerId, bodySite, symptomNotes])

  const resetAssessment = () => { setResult(null); setError(null) }

  // ─── Render ─────────────────────────────────────────────────────────────────

  if (!hasPermission) return (
    <View className="flex-1 bg-dark-background items-center justify-center p-7">
      <Ionicons name="camera-outline" size={48} color={COLORS.cyan} />
      <Text className="text-text-white font-body-semibold text-xl mt-4 text-center">Camera access needed</Text>
      <Text className="text-[#B8C4C8] font-body text-sm leading-[21px] mt-2 text-center">Allow camera access to scan a skin area securely.</Text>
      <TouchableOpacity onPress={requestPermission} className="bg-cyan rounded-full mt-5 px-5.5 py-3">
        <Text className="text-dark-background font-body-semibold text-sm">Allow camera access</Text>
      </TouchableOpacity>
      <TouchableOpacity onPress={handleGalleryUpload} className="flex-row items-center justify-center gap-2 bg-background rounded-full mt-3 px-5.5 py-3">
        <Ionicons name="image-outline" size={18} color={COLORS.darkBackground} />
        <Text className="text-dark-background font-body-semibold text-sm">Upload from Gallery</Text>
      </TouchableOpacity>
    </View>
  )
  if (!device) return (
    <View className="flex-1 bg-dark-background items-center justify-center p-7">
      <Text className="text-text-white font-body-semibold text-xl mt-4 text-center">Camera unavailable</Text>
      <Text className="text-[#B8C4C8] font-body text-sm leading-[21px] mt-2 text-center">The camera device is not available on this device.</Text>
      <TouchableOpacity onPress={handleGalleryUpload} className="flex-row items-center justify-center gap-2 bg-background rounded-full mt-3 px-5.5 py-3">
        <Ionicons name="image-outline" size={18} color={COLORS.darkBackground} />
        <Text className="text-dark-background font-body-semibold text-sm">Upload from Gallery</Text>
      </TouchableOpacity>
    </View>
  )

  return (
    <View className="flex-1 bg-black">
      {/* 1 · Camera Viewport */}
      <Camera
        style={StyleSheet.absoluteFill}
        device={device}
        isActive={isFocused && !result && !isLoading}
        outputs={[photoOutput]}
        zoom={zoom}
        torchMode={isTorchOn ? 'on' : 'off'}
      />

      {/* 2 · Scanning UI (hidden when showing result) */}
      {!result && !isLoading && !error && (
        <>
          <View className="absolute top-0 left-0 right-0 z-[2] flex-row items-center px-5" style={{ paddingTop: insets.top + 8 }}>
            <TouchableOpacity
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
              className="w-[38px] h-[38px] justify-center"
              accessibilityLabel="Go back"
            >
              <Ionicons name="arrow-back" size={24} color={COLORS.textWhite} />
            </TouchableOpacity>
            <Text className="flex-1 text-text-white font-heading text-[28px]">Varna</Text>
            <View className="flex-row items-center gap-2.5">
              <TouchableOpacity
                onPress={handleToggleTorch}
                className={`w-[38px] h-[38px] rounded-full items-center justify-center ${
                  isTorchOn ? 'bg-[#FACC15]/25 border border-[#FACC15]' : 'bg-black/35'
                }`}
                accessibilityLabel={isTorchOn ? 'Disable flash' : 'Enable flash'}
              >
                <Ionicons name={isTorchOn ? 'flash' : 'flash-off-outline'} size={18} color={isTorchOn ? '#FACC15' : '#FFFFFF'} />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => router.push('/(tabs)/profile')}
                className="w-[38px] h-[38px] rounded-full bg-black/35 items-center justify-center"
                accessibilityLabel="Open profile"
              >
                <Ionicons name="person-outline" size={18} color={COLORS.textWhite} />
              </TouchableOpacity>
            </View>
          </View>
          <View className="absolute top-[92px] left-5 right-5 z-[2] items-center">
            <Text className="text-text-white font-body-semibold text-[28px] mb-1">Skin Scan</Text>
            <Text className="text-white/85 font-body text-[13px] text-center">Align the area of interest to begin your analysis.</Text>
            {bodySite && (
              <View className="flex-row items-center gap-1.5 bg-cyan/20 px-2.5 py-1 rounded-xl mt-1.5 border border-cyan/40">
                <Ionicons name="location-sharp" size={12} color={COLORS.cyan} />
                <Text className="text-cyan font-body-semibold text-[11px]">Target: {bodySite}</Text>
              </View>
            )}
          </View>
          <View className="absolute inset-0 justify-center items-center pb-[130px]" pointerEvents="none">
            <View
              className="rounded-3xl border border-cyan/35 bg-cyan/[0.08] items-center justify-center"
              style={{ width: FRAME_SIZE, height: FRAME_SIZE }}
            >
              <View className="absolute w-8 h-8 border-cyan -top-[1px] -left-[1px] border-l-2 border-t-2 rounded-tl-[10px]" />
              <View className="absolute w-8 h-8 border-cyan -top-[1px] -right-[1px] border-r-2 border-t-2 rounded-tr-[10px]" />
              <View className="absolute w-8 h-8 border-cyan -bottom-[1px] -left-[1px] border-l-2 border-b-2 rounded-bl-[10px]" />
              <View className="absolute w-8 h-8 border-cyan -bottom-[1px] -right-[1px] border-r-2 border-b-2 rounded-br-[10px]" />
              <View className="w-[72px] h-[72px] rounded-full border-2 border-cyan/65 items-center justify-center bg-cyan/[0.12]">
                <Ionicons name="scan-outline" size={28} color={COLORS.cyan} />
              </View>
            </View>
          </View>

          {/* Floating Zoom Switcher */}
          <View
            className="absolute self-center flex-row bg-[#10161A]/75 rounded-full p-1 gap-1 border border-white/20 z-[3]"
            style={{ bottom: Math.max(insets.bottom + 215, 235) }}
          >
            <TouchableOpacity
              onPress={() => handleZoomChange(1.0)}
              className={`px-3.5 py-1.5 rounded-2xl ${zoom === 1.0 ? 'bg-cyan' : ''}`}
              activeOpacity={0.8}
            >
              <Text className={`font-body-semibold text-xs ${zoom === 1.0 ? 'text-dark-background' : 'text-text-white'}`}>1x</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => handleZoomChange(2.0)}
              className={`px-3.5 py-1.5 rounded-2xl ${zoom === 2.0 ? 'bg-cyan' : ''}`}
              activeOpacity={0.8}
            >
              <Text className={`font-body-semibold text-xs ${zoom === 2.0 ? 'text-dark-background' : 'text-text-white'}`}>2x Macro</Text>
            </TouchableOpacity>
          </View>

          <View
            className="absolute bottom-0 left-0 right-0 px-5 gap-2.5 bg-black/[0.48] pt-4.5"
            style={{ paddingBottom: Math.max(insets.bottom + 20, 28) }}
          >
            <TouchableOpacity onPress={handleCapture} className="flex-row justify-center items-center gap-2 bg-dark-background py-[15px] rounded-full border border-white/75" activeOpacity={0.85}>
              <Ionicons name="scan-outline" size={20} color={COLORS.textWhite} />
              <Text className="text-text-white font-body-semibold text-sm">Scan Now</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={handleGalleryUpload} className="flex-row justify-center items-center gap-2 bg-cyan py-[15px] rounded-full" activeOpacity={0.85}>
              <Ionicons name="image-outline" size={20} color={COLORS.darkBackground} />
              <Text className="text-dark-background font-body-semibold text-sm">Upload from Gallery</Text>
            </TouchableOpacity>
            <View className="flex-row items-center bg-background p-3 rounded-[14px] mt-1">
              <View className="w-[38px] h-[38px] rounded-full bg-primary-light items-center justify-center mr-2.5">
                <Ionicons name="bulb-outline" size={20} color={COLORS.primary} />
              </View>
              <View className="flex-1">
                <Text className="font-body-semibold text-[10px] tracking-[0.7px] text-primary mb-0.5">DERMATOLOGIST TIP</Text>
                <Text className="font-body text-xs leading-[17px] text-[#3D494D]">Use bright, even lighting and keep the lesion centered and in focus.</Text>
              </View>
            </View>
          </View>
        </>
      )}

      {/* 3 · Loading State */}
      {isLoading && <ActivityIndicator size="large" color={COLORS.cyan} style={StyleSheet.absoluteFill} />}

      {/* 4 · Result Display (Full Screen Component) */}
      {result?.success && result.riskAssessment && result.modelOutput && (
        <View style={StyleSheet.absoluteFill}>
          <UrgentResult
            modelOutput={result.modelOutput}
            riskAssessment={result.riskAssessment}
            processingTimeMs={result.processingTimeMs}
            onSave={handleSaveToHistory}
            onRetake={resetAssessment}
            isSaving={isSaving}
            bodySite={bodySite}
            symptomNotes={symptomNotes}
          />
        </View>
      )}

      {/* 5 · Rejection Fallback */}
      {(error || (result && !result.success)) && (
        <View className="absolute inset-0 bg-black items-center justify-center p-5">
          <Ionicons name="alert-circle" size={64} color={COLORS.riskHigh} />
          <Text className="text-text-white text-xl font-bold mt-5">{result?.error ? 'Image Rejected' : 'Assessment Failed'}</Text>
          <Text className="text-text-white text-center mt-2.5 mb-5">{error || result?.error || 'The image could not be processed'}</Text>
          <TouchableOpacity onPress={resetAssessment} className="bg-cyan py-3 px-7.5 rounded-full">
            <Text className="text-black font-bold">Retry</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  )
}

