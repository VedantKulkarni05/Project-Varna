/**
 * Scan Screen
 *
 * White, scrollable layout based on assets/SC/Skin Scan.pdf, with an
 * embedded camera card and actions above the floating tab bar.
 */

import { getPreviewControls } from '@/src/camera/previewControls'
import ScanViewfinder from '@/src/features/scan/components/ScanViewfinder'
import type { SkinAssessmentResult } from '@/src/ml'
import { runSkinAssessment } from '@/src/ml'
import { cropToScanGuide } from '@/src/ml/scanImage'
import { saveScanResult } from '@/src/storage'
import { removeTemporaryScanFile } from '@/src/storage/photos/scanFiles'
import { ownerScreen, useSession } from '@/src/context/SessionContext'
import { COLORS } from '@/src/theme/theme'
import { Ionicons } from '@expo/vector-icons'
import { useIsFocused } from '@react-navigation/native'
import * as Haptics from 'expo-haptics'
import * as ImagePicker from 'expo-image-picker'
import { useFocusEffect, useRouter } from 'expo-router'
import { useSQLiteContext } from 'expo-sqlite'
import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  AppState,
  ScrollView,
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
import UrgentResult from '@/src/features/scan/components/UrgentResult'

// ─── Component ────────────────────────────────────────────────────────────────

function ScanScreen() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const isFocused = useIsFocused()
  const { activeOwnerId, isCurrentOwner, takeScanContext } = useSession()
  const [{ bodySite, symptomNotes }, setScanContext] = useState({ bodySite: '', symptomNotes: '' })

  useFocusEffect(useCallback(() => {
    const draft = takeScanContext()
    setScanContext(draft ?? { bodySite: '', symptomNotes: '' })
  }, [takeScanContext]))

  const [result, setResult] = useState<SkinAssessmentResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [zoom, setZoom] = useState(1.0)
  const [isTorchOn, setIsTorchOn] = useState(false)
  const [appState, setAppState] = useState(AppState.currentState)
  const [readyDeviceId, setReadyDeviceId] = useState<string | null>(null)
  const [isCapturing, setIsCapturing] = useState(false)
  const captureInFlight = useRef(false)
  const [cameraPosition, setCameraPosition] = useState<'back' | 'front'>('back')

  const isSavingRef = useRef(false)
  const capturedTempUri = useRef<string | null>(null)
  const mounted = useRef(false)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      if (!isSavingRef.current) void removeTemporaryScanFile(capturedTempUri.current)
    }
  }, [])
  const db = useSQLiteContext()
  const backDevice = useCameraDevice('back')
  const frontDevice = useCameraDevice('front')
  const device = cameraPosition === 'back' ? backDevice : frontDevice
  const { hasPermission, requestPermission } = useCameraPermission()
  const photoOutput = usePhotoOutput()
  const isCameraActive = hasPermission && isFocused && appState === 'active' && !isLoading && !result && !error
  const isCameraReady = isCameraActive && !!device && readyDeviceId === device.id

  useEffect(() => {
    const subscription = AppState.addEventListener('change', setAppState)
    return () => subscription.remove()
  }, [])

  useEffect(() => {
    if (!isCameraActive || !hasPermission) setReadyDeviceId(null)
  }, [isCameraActive, hasPermission])

  // ─── Assessment Logic ───────────────────────────────────────────────────────

  const performAssessment = async (filePath: string) => {
    let crop: string | undefined
    try {
      if (!mounted.current || !isCurrentOwner()) return
      setIsLoading(true)
      setError(null)
      crop = await cropToScanGuide(filePath)
      if (!mounted.current || !isCurrentOwner()) return
      const assessment = await runSkinAssessment(crop)
      if (!mounted.current || !isCurrentOwner()) return
      if (assessment.success) {
        capturedTempUri.current = crop
        crop = undefined
      }
      setResult(assessment)
    } catch {
      if (mounted.current && isCurrentOwner()) setError('Could not process this image. Please try another photo.')
    } finally {
      await Promise.all([removeTemporaryScanFile(filePath), removeTemporaryScanFile(crop)])
      if (mounted.current) setIsLoading(false)
    }
  }

  const runImageInput = async (getFile: () => Promise<string | undefined>, failure: string) => {
    if (captureInFlight.current || !isCurrentOwner()) return
    captureInFlight.current = true
    setIsCapturing(true)
    try {
      const file = await getFile()
      if (file) await performAssessment(file)
    } catch {
      if (mounted.current && isCurrentOwner()) Alert.alert(failure, 'Please try again.')
    } finally {
      captureInFlight.current = false
      if (mounted.current) setIsCapturing(false)
    }
  }

  const handleCapture = async () => {
    if (!isCameraReady) return
    await runImageInput(async () => {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
      return (await photoOutput.capturePhotoToFile({}, {})).filePath
    }, 'Could not take photo')
  }

  const handleGalleryUpload = async () => {
    await runImageInput(async () => {
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 1,
      })
      return picked.canceled ? undefined : picked.assets[0]?.uri
    }, 'Could not open gallery')
  }

  const handleZoomChange = (targetZoom: number) => {
    if (!isCameraReady || isCapturing) return
    if (zoom !== targetZoom) {
      void Haptics.selectionAsync()
      setZoom(targetZoom)
    }
  }

  const handleToggleTorch = () => {
    if (!isCameraReady || isCapturing || !device?.hasTorch) return
    void Haptics.selectionAsync()
    setIsTorchOn(t => !t)
  }

  const handleSwitchCamera = () => {
    if (!isCameraReady || isCapturing) return
    setReadyDeviceId(null)
    void Haptics.selectionAsync()
    setIsTorchOn(false)
    setZoom(1.0)
    setCameraPosition(position => position === 'back' ? 'front' : 'back')
  }

  // ─── Save Flow ──────────────────────────────────────────────────────────────

  const handleSaveToHistory = useCallback(async () => {
    if (!isCurrentOwner()) return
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
        isCurrent: isCurrentOwner,
        bodySite: bodySite || null,
        symptomNotes: symptomNotes || null,
      })
      await removeTemporaryScanFile(capturedTempUri.current)
      capturedTempUri.current = null
      if (!isCurrentOwner() || !mounted.current) return
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      router.push('/(tabs)/history')
    } catch {
      if (isCurrentOwner() && mounted.current) Alert.alert('Unable to save scan', 'Your scan was not saved. Please try again.')
    } finally {
      isSavingRef.current = false
      if (mounted.current) setIsSaving(false)
      if (!isCurrentOwner() || !mounted.current) await removeTemporaryScanFile(capturedTempUri.current)
    }
  }, [db, result, router, activeOwnerId, bodySite, symptomNotes, isCurrentOwner])

  const resetAssessment = () => {
    if (isSavingRef.current) return
    void removeTemporaryScanFile(capturedTempUri.current)
    capturedTempUri.current = null
    setResult(null)
    setError(null)
  }

  // ─── Render ─────────────────────────────────────────────────────────────────

  if (result?.success && result.riskAssessment && result.modelOutput) {
    return (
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
    )
  }

  if (error || (result && !result.success)) {
    return (
      <View className="flex-1 bg-dark-background items-center justify-center px-7" style={{ paddingTop: insets.top, paddingBottom: Math.max(insets.bottom + 140, 160) }}>
        <Ionicons name="alert-circle-outline" size={64} color={COLORS.riskHigh} />
        <Text className="text-text-white font-body-semibold text-xl mt-5">{result?.error ? 'Image Rejected' : 'Assessment Failed'}</Text>
        <Text className="text-text-white font-body text-center mt-2.5 mb-5">{error || result?.error || 'The image could not be processed'}</Text>
        <TouchableOpacity onPress={resetAssessment} className="bg-cyan py-3 px-7 rounded-full" accessibilityRole="button">
          <Text className="text-text-primary font-body-semibold text-sm">Retry</Text>
        </TouchableOpacity>
      </View>
    )
  }

  const isCameraAvailable = hasPermission && !!device

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-4 pt-2"
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom + 140, 160) }}
        showsVerticalScrollIndicator={false}
      >
        <View className="flex-row items-center mb-7">
          <TouchableOpacity
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
            className="w-11 h-11 items-center justify-center"
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Ionicons name="arrow-back" size={24} color={COLORS.textSecondaryAlt} />
          </TouchableOpacity>
          <Text className="flex-1 text-text-link font-heading-medium text-[26px] ml-1">Varna</Text>
          <TouchableOpacity
            onPress={() => router.push('/(tabs)/profile')}
            className="w-11 h-11 rounded-full bg-surface-alt border border-border items-center justify-center"
            accessibilityRole="button"
            accessibilityLabel="Open profile"
          >
            <Ionicons name="person-outline" size={23} color={COLORS.textLink} />
          </TouchableOpacity>
        </View>

        <View className="items-center mb-8">
          <Text className="text-text-primary font-body-semibold text-title-lg mb-2">Skin Scan</Text>
          <Text className="text-text-secondary-alt font-body text-sm leading-[22px] text-center">Align the area of interest to begin your analysis.</Text>
          {bodySite && (
            <View className="flex-row items-center gap-1.5 bg-primary-light px-3 py-1.5 rounded-full mt-3">
              <Ionicons name="location-outline" size={14} color={COLORS.primary} />
              <Text className="text-primary font-body-semibold text-xs">Target: {bodySite}</Text>
            </View>
          )}
        </View>

        <ScanViewfinder
          isCameraAvailable={isCameraAvailable}
          canUseTorch={isCameraReady && !isCapturing && !!device?.hasTorch}
          isTorchOn={isTorchOn}
          onToggleTorch={handleToggleTorch}
          canSwitchCamera={isCameraReady && !isCapturing && !!backDevice && !!frontDevice}
          onSwitchCamera={handleSwitchCamera}
          zoom={zoom}
          canZoom={isCameraReady && !isCapturing && !!device && device.maxZoom >= 2}
          onZoomChange={handleZoomChange}
        >
          {hasPermission && device ? (
            <Camera
              key={device.id}
              style={StyleSheet.absoluteFill}
              device={device}
              isActive={isCameraActive}
              onPreviewStarted={() => { if (isCameraActive) setReadyDeviceId(device.id) }}
              onPreviewStopped={() => setReadyDeviceId(current => current === device.id ? null : current)}
              onStopped={() => setReadyDeviceId(current => current === device.id ? null : current)}
              onInterruptionStarted={() => setReadyDeviceId(null)}
              outputs={[photoOutput]}
              {...getPreviewControls({
                active: isCameraActive,
                deviceId: device.id,
                readyDeviceId,
                zoom,
                minZoom: device.minZoom,
                maxZoom: device.maxZoom,
                hasTorch: device.hasTorch,
                torchOn: isTorchOn,
              })}
              // TextureView allows the preview to scroll and clip to the rounded card on Android.
              implementationMode="compatible"
              pointerEvents="none"
            />
          ) : (
            <View className="flex-1 items-center justify-center px-7">
              <Ionicons name="camera-outline" size={44} color={COLORS.primary} />
              <Text className="text-text-primary font-body-semibold text-lg text-center mt-4">{hasPermission ? 'Camera unavailable' : 'Camera access needed'}</Text>
              <Text className="text-text-secondary font-body text-sm leading-[21px] text-center mt-2">
                {hasPermission ? 'You can still upload a photo from your gallery below.' : 'Allow camera access to scan a skin area securely, or upload a photo below.'}
              </Text>
              {!hasPermission && (
                <TouchableOpacity onPress={requestPermission} className="bg-cyan rounded-full mt-5 px-5 py-3" accessibilityRole="button">
                  <Text className="text-text-primary font-body-semibold text-sm">Allow camera access</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        </ScanViewfinder>

        <View className="gap-4 mt-8">
          <TouchableOpacity
            onPress={handleCapture}
            disabled={!isCameraReady || isCapturing}
            accessibilityRole="button"
            accessibilityState={{ disabled: !isCameraReady || isCapturing }}
            className={`flex-row items-center justify-center gap-2 bg-cta-bg py-4 rounded-full shadow-card ${isCameraReady && !isCapturing ? '' : 'opacity-40'}`}
            activeOpacity={0.85}
          >
            <Ionicons name="scan-outline" size={22} color={COLORS.textWhite} />
            <Text className="text-text-white font-body-semibold text-base">Scan Now</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={handleGalleryUpload}
            disabled={isLoading || isCapturing}
            accessibilityRole="button"
            className="flex-row items-center justify-center gap-2 bg-cyan py-4 rounded-full"
            activeOpacity={0.85}
          >
            <Ionicons name="images-outline" size={22} color={COLORS.textPrimary} />
            <Text className="text-text-primary font-body-semibold text-base">Upload from Gallery</Text>
          </TouchableOpacity>
        </View>

        <View className="relative flex-row items-start gap-3 bg-surface border border-border rounded-card-md p-4 mt-8 overflow-hidden shadow-card">
          <View className="absolute -top-10 -right-8 w-24 h-24 rounded-full bg-primary-light/70" pointerEvents="none" />
          <View className="w-10 h-10 rounded-full bg-primary-light items-center justify-center">
            <Ionicons name="bulb" size={23} color={COLORS.textLink} />
          </View>
          <View className="flex-1">
            <Text className="font-body-semibold text-[10px] tracking-[0.5px] text-text-link mb-1.5">DERMATOLOGIST TIP</Text>
            <Text className="font-body text-sm leading-[23px] text-text-secondary-alt">For best results, ensure the area is well-lit and centered in the viewfinder. Avoid shadows and glare for accurate analysis.</Text>
          </View>
        </View>
      </ScrollView>

      {isLoading && (
        <View className="absolute inset-0 bg-white/95 items-center justify-center px-7" accessibilityLiveRegion="polite">
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text className="font-body-semibold text-lg text-text-primary mt-4">Analyzing your image</Text>
          <Text className="font-body text-sm text-text-secondary text-center mt-2">Your image is processed privately on this device.</Text>
        </View>
      )}
    </View>
  )
}


export default ownerScreen(ScanScreen)
