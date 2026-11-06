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
import { Ionicons } from '@expo/vector-icons'
import { useIsFocused } from '@react-navigation/native'
import * as Haptics from 'expo-haptics'
import * as ImagePicker from 'expo-image-picker'
import { scanStyles as styles } from '@/styles/scan.styles'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useSQLiteContext } from 'expo-sqlite'
import React, { useCallback, useRef, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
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
    <View style={styles.permissionScreen}>
      <Ionicons name="camera-outline" size={48} color="#49CBEB" />
      <Text style={styles.permissionTitle}>Camera access needed</Text>
      <Text style={styles.permissionText}>Allow camera access to scan a skin area securely.</Text>
      <TouchableOpacity onPress={requestPermission} style={styles.permissionButton}>
        <Text style={styles.permissionButtonText}>Allow camera access</Text>
      </TouchableOpacity>
      <TouchableOpacity onPress={handleGalleryUpload} style={styles.uploadButtonFallback}>
        <Ionicons name="image-outline" size={18} color="#10161A" />
        <Text style={styles.uploadButtonFallbackText}>Upload from Gallery</Text>
      </TouchableOpacity>
    </View>
  )
  if (!device) return (
    <View style={styles.permissionScreen}>
      <Text style={styles.permissionTitle}>Camera unavailable</Text>
      <Text style={styles.permissionText}>The camera device is not available on this device.</Text>
      <TouchableOpacity onPress={handleGalleryUpload} style={styles.uploadButtonFallback}>
        <Ionicons name="image-outline" size={18} color="#10161A" />
        <Text style={styles.uploadButtonFallbackText}>Upload from Gallery</Text>
      </TouchableOpacity>
    </View>
  )

  return (
    <View style={styles.container}>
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
          <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
            <TouchableOpacity
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
              style={styles.backButton}
              accessibilityLabel="Go back"
            >
              <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
            </TouchableOpacity>
            <Text style={styles.brand}>Varna</Text>
            <View style={styles.topBarActions}>
              <TouchableOpacity
                onPress={handleToggleTorch}
                style={[styles.topBarButton, isTorchOn && styles.topBarButtonActive]}
                accessibilityLabel={isTorchOn ? 'Disable flash' : 'Enable flash'}
              >
                <Ionicons name={isTorchOn ? 'flash' : 'flash-off-outline'} size={18} color={isTorchOn ? '#FACC15' : '#FFFFFF'} />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => router.push('/(tabs)/profile')}
                style={styles.profileButton}
                accessibilityLabel="Open profile"
              >
                <Ionicons name="person-outline" size={18} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          </View>
          <View style={styles.scanIntro}>
            <Text style={styles.screenTitle}>Skin Scan</Text>
            <Text style={styles.screenSubtitle}>Align the area of interest to begin your analysis.</Text>
            {bodySite && (
              <View style={styles.targetSiteBadge}>
                <Ionicons name="location-sharp" size={12} color="#49CBEB" />
                <Text style={styles.targetSiteText}>Target: {bodySite}</Text>
              </View>
            )}
          </View>
          <View style={styles.centerGuideContainer} pointerEvents="none">
            <View style={styles.frame}>
              <View style={[styles.corner, styles.cornerTopLeft]} />
              <View style={[styles.corner, styles.cornerTopRight]} />
              <View style={[styles.corner, styles.cornerBottomLeft]} />
              <View style={[styles.corner, styles.cornerBottomRight]} />
              <View style={styles.focusCircle}><Ionicons name="scan-outline" size={28} color="#49CBEB" /></View>
            </View>
          </View>

          {/* Floating Zoom Switcher */}
          <View style={[styles.zoomContainer, { bottom: Math.max(insets.bottom + 215, 235) }]}>
            <TouchableOpacity
              onPress={() => handleZoomChange(1.0)}
              style={[styles.zoomPill, zoom === 1.0 && styles.zoomPillActive]}
              activeOpacity={0.8}
            >
              <Text style={[styles.zoomText, zoom === 1.0 && styles.zoomTextActive]}>1x</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => handleZoomChange(2.0)}
              style={[styles.zoomPill, zoom === 2.0 && styles.zoomPillActive]}
              activeOpacity={0.8}
            >
              <Text style={[styles.zoomText, zoom === 2.0 && styles.zoomTextActive]}>2x Macro</Text>
            </TouchableOpacity>
          </View>

          <View style={[styles.bottomPanel, { paddingBottom: Math.max(insets.bottom + 20, 28) }]}>
            <TouchableOpacity onPress={handleCapture} style={styles.scanButton} activeOpacity={0.85}>
              <Ionicons name="scan-outline" size={20} color="#FFFFFF" />
              <Text style={styles.scanButtonText}>Scan Now</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={handleGalleryUpload} style={styles.uploadButton} activeOpacity={0.85}>
              <Ionicons name="image-outline" size={20} color="#10161A" />
              <Text style={styles.uploadButtonText}>Upload from Gallery</Text>
            </TouchableOpacity>
            <View style={styles.tipCard}>
              <View style={styles.tipIcon}><Ionicons name="bulb-outline" size={20} color="#087C94" /></View>
              <View style={styles.tipCopy}>
                <Text style={styles.tipHeading}>DERMATOLOGIST TIP</Text>
                <Text style={styles.tipText}>Use bright, even lighting and keep the lesion centered and in focus.</Text>
              </View>
            </View>
          </View>
        </>
      )}

      {/* 3 · Loading State */}
      {isLoading && <ActivityIndicator size="large" color="#49CBEB" style={StyleSheet.absoluteFill} />}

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
        <View style={styles.errorOverlay}>
          <Ionicons name="alert-circle" size={64} color="#EF4444" />
          <Text style={styles.errorText}>{result?.error ? 'Image Rejected' : 'Assessment Failed'}</Text>
          <Text style={styles.errorSubtext}>{error || result?.error || 'The image could not be processed'}</Text>
          <TouchableOpacity onPress={resetAssessment} style={styles.retryButton}><Text style={styles.retryButtonText}>Retry</Text></TouchableOpacity>
        </View>
      )}
    </View>
  )
}

