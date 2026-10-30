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
import { saveScanResult } from '@/src/storage'
import { Ionicons } from '@expo/vector-icons'
import * as ImagePicker from 'expo-image-picker'
import { useRouter } from 'expo-router'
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

  const [result, setResult] = useState<SkinAssessmentResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [isSaving, setIsSaving] = useState(false)

  const capturedTempUri = useRef<string | null>(null)
  const db = useSQLiteContext()
  const device = useCameraDevice('back')
  const { hasPermission, requestPermission } = useCameraPermission()
  const photoOutput = usePhotoOutput()

  // ─── Assessment Logic ───────────────────────────────────────────────────────

  const performAssessment = async (filePath: string) => {
    try {
      setIsLoading(true); setError(null);
      capturedTempUri.current = filePath
      const assessment = await runSkinAssessment(filePath)
      setResult(assessment)
    } catch {
      setError('Failed to analyze'); capturedTempUri.current = null
    } finally {
      setIsLoading(false)
    }
  }

  const handleCapture = async () => {
    if (!photoOutput) { setError('Camera not ready'); return }
    const photoFile = await photoOutput.capturePhotoToFile({}, {})
    await performAssessment(photoFile.filePath)
  }

  const handleGalleryUpload = async () => {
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

  // ─── Save Flow (Replaces the temporary pop-up) ──────────────────────────────
  // The Urgent/Result components are displayed fully in the overlay.
  // Save button in those components will call this handler.

  const handleSaveToHistory = useCallback(async () => {
    if (!result || !capturedTempUri.current) {
      Alert.alert('Unable to save scan', 'Please retake the photo and try again.')
      return
    }

    try {
      setIsSaving(true)
      await saveScanResult(db, capturedTempUri.current, result)
      capturedTempUri.current = null
      router.push('/(tabs)/history')
    } catch (saveError) {
      console.error('[Scan] Failed to save scan:', saveError)
      Alert.alert('Unable to save scan', 'Your scan was not saved. Please try again.')
    } finally {
      setIsSaving(false)
    }
  }, [db, result, router])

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
    </View>
  )
  if (!device) return (
    <View style={styles.permissionScreen}>
      <Text style={styles.permissionTitle}>Camera unavailable</Text>
      <Text style={styles.permissionText}>Please connect a camera and try again.</Text>
    </View>
  )

  return (
    <View style={styles.container}>
      {/* 1 · Camera Viewport */}
      <Camera style={StyleSheet.absoluteFill} device={device} isActive={true} outputs={[photoOutput]} />

      {/* 2 · Scanning UI (hidden when showing result) */}
      {!result && !isLoading && !error && (
        <>
          <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
            <TouchableOpacity onPress={() => router.back()} style={styles.backButton} accessibilityLabel="Go back">
              <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
            </TouchableOpacity>
            <Text style={styles.brand}>Varna</Text>
            <View style={styles.profileButton}><Ionicons name="person-outline" size={18} color="#FFFFFF" /></View>
          </View>
          <View style={styles.scanIntro}>
            <Text style={styles.screenTitle}>Skin Scan</Text>
            <Text style={styles.screenSubtitle}>Align the area of interest to begin your analysis.</Text>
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
          />
        </View>
      )}

      {/* 5 · Rejection Fallback */}
      {(error || (result && !result.success)) && (
        <View style={styles.errorOverlay}>
          <Ionicons name="alert-circle" size={64} color="#EF4444" />
          <Text style={styles.errorText}>Assessment Failed</Text>
          <Text style={styles.errorSubtext}>{error || 'The image could not be processed'}</Text>
          <TouchableOpacity onPress={resetAssessment} style={styles.retryButton}><Text style={styles.retryButtonText}>Retry</Text></TouchableOpacity>
        </View>
      )}
    </View>
  )
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  topBar: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 2, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20 },
  backButton: { width: 38, height: 38, justifyContent: 'center' },
  brand: { flex: 1, color: '#FFFFFF', fontFamily: 'CormorantGaramond_700Bold_Italic', fontSize: 28 },
  profileButton: { width: 38, height: 38, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center' },
  scanIntro: { position: 'absolute', top: 92, left: 20, right: 20, zIndex: 2, alignItems: 'center' },
  screenTitle: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 28, marginBottom: 6 },
  screenSubtitle: { color: 'rgba(255,255,255,0.85)', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 13, textAlign: 'center' },
  centerGuideContainer: { ...StyleSheet.absoluteFillObject, justifyContent: 'center', alignItems: 'center', paddingBottom: 130 },
  frame: { width: FRAME_SIZE, height: FRAME_SIZE, borderRadius: 24, borderWidth: 1, borderColor: 'rgba(73,203,235,0.35)', backgroundColor: 'rgba(73,203,235,0.08)', alignItems: 'center', justifyContent: 'center' },
  corner: { position: 'absolute', width: 32, height: 32, borderColor: '#49CBEB' },
  cornerTopLeft: { top: -1, left: -1, borderLeftWidth: 2, borderTopWidth: 2, borderTopLeftRadius: 10 },
  cornerTopRight: { top: -1, right: -1, borderRightWidth: 2, borderTopWidth: 2, borderTopRightRadius: 10 },
  cornerBottomLeft: { bottom: -1, left: -1, borderLeftWidth: 2, borderBottomWidth: 2, borderBottomLeftRadius: 10 },
  cornerBottomRight: { bottom: -1, right: -1, borderRightWidth: 2, borderBottomWidth: 2, borderBottomRightRadius: 10 },
  focusCircle: { width: 72, height: 72, borderRadius: 36, borderWidth: 2, borderColor: 'rgba(73,203,235,0.65)', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(73,203,235,0.12)' },
  bottomPanel: { position: 'absolute', bottom: 0, left: 0, right: 0, paddingHorizontal: 20, gap: 10, backgroundColor: 'rgba(0,0,0,0.48)', paddingTop: 18 },
  scanButton: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, backgroundColor: '#10161A', paddingVertical: 15, borderRadius: 28, borderWidth: 1, borderColor: 'rgba(255,255,255,0.75)' },
  scanButtonText: { color: '#FFF', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 14 },
  uploadButton: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, backgroundColor: '#49CBEB', paddingVertical: 15, borderRadius: 28 },
  uploadButtonText: { color: '#10161A', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 14 },
  tipCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', padding: 12, borderRadius: 14, marginTop: 4 },
  tipIcon: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#DDF6FB', alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  tipCopy: { flex: 1 },
  tipHeading: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 10, letterSpacing: 0.7, color: '#087C94', marginBottom: 3 },
  tipText: { fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12, lineHeight: 17, color: '#3D494D' },
  permissionScreen: { flex: 1, backgroundColor: '#10161A', alignItems: 'center', justifyContent: 'center', padding: 28 },
  permissionTitle: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 20, marginTop: 16, textAlign: 'center' },
  permissionText: { color: '#B8C4C8', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 14, lineHeight: 21, marginTop: 8, textAlign: 'center' },
  permissionButton: { backgroundColor: '#49CBEB', borderRadius: 24, marginTop: 20, paddingHorizontal: 22, paddingVertical: 13 },
  permissionButtonText: { color: '#10161A', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 14 },
  errorOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'black', alignItems: 'center', justifyContent: 'center', padding: 20 },
  errorText: { color: 'white', fontSize: 20, fontWeight: '700', marginTop: 20 },
  errorSubtext: { color: 'white', textAlign: 'center', marginTop: 10, marginBottom: 20 },
  retryButton: { backgroundColor: '#49CBEB', paddingVertical: 12, paddingHorizontal: 30, borderRadius: 20 },
  retryButtonText: { color: 'black', fontWeight: '700' }
})
