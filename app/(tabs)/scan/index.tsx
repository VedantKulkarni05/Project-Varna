import type { SkinAssessmentResult } from '@/src/ml';
import { formatProbability, runSkinAssessment } from '@/src/ml';
import { Ionicons } from '@expo/vector-icons';
import * as FileSystem from 'expo-file-system/legacy';
import React, { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Dimensions,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
    Camera,
    CameraDevice,
    useCameraDevice,
    useCameraPermission,
    usePhotoOutput,
} from 'react-native-vision-camera';
import { RISK_CONFIDENCE_THRESHOLD } from '../../../src/ml/riskLogic';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const FRAME_SIZE = Math.min(SCREEN_WIDTH * 0.75, 300);

export default function ScanScreen() {
  const insets = useSafeAreaInsets();
  const [result, setResult] = useState<SkinAssessmentResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isTorchEnabled, setIsTorchEnabled] = useState(false);
  const [isCameraFront, setIsCameraFront] = useState(false);

  const device = useCameraDevice(isCameraFront ? 'front' : 'back');
  const { hasPermission, requestPermission } = useCameraPermission();
  const photoOutput = usePhotoOutput();

  const canUseTorch = !isCameraFront && (device?.hasTorch ?? false);

  useEffect(() => {
    if (!hasPermission) {
      requestPermission().catch((permissionError) => {
        console.error('[Camera] Permission request failed:', permissionError);
        Alert.alert(
          'Camera Permission Required',
          'Project Varna needs camera access to capture skin lesion images for assessment.'
        );
      });
    }
  }, [hasPermission, requestPermission]);

  const handleCapture = async () => {
    if (!photoOutput) {
      setError('Camera is not ready yet');
      return;
    }

    try {
      setIsLoading(true);
      setError(null);
      setResult(null);

      // Capture directly to a temporary file to avoid retaining an in-memory Photo object.
      const photoFile = await photoOutput.capturePhotoToFile(
        {
          flashMode: isTorchEnabled ? 'on' : 'off',
        },
        {}
      );

      const filePath = photoFile.filePath;

      console.log('[Camera] Saved photo to temporary file:', filePath);

      // Run full skin assessment pipeline
      const assessment = await runSkinAssessment(filePath);
      setResult(assessment);
      if (!assessment.success && assessment.error) {
        setError(assessment.error);
      }
    } catch (err) {
      console.error('[Camera] Assessment failed:', err);
      const errorMessage =
        err instanceof Error ? err.message : 'Failed to analyze image';
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const handleGalleryUpload = async () => {
    try {
      const ImagePicker = await import('expo-image-picker');

      const { status } =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Permission Required',
          'Project Varna needs access to your gallery to select images for assessment.'
        );
        return;
      }

      const pickerResult = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 1,
      });

      if (
        !pickerResult.canceled &&
        pickerResult.assets &&
        pickerResult.assets.length > 0
      ) {
        const asset = pickerResult.assets[0];
        let filePath = asset.uri;

        if (
          asset.uri.startsWith('content://') ||
          asset.uri.startsWith('assets-library://')
        ) {
          try {
            const fileName = `gallery-image-${Date.now()}.jpg`;
            const localUri = `${FileSystem.cacheDirectory}${fileName}`;
            await FileSystem.copyAsync({
              from: asset.uri,
              to: localUri,
            });
            filePath = localUri;
          } catch (copyError) {
            console.error('[Gallery] Failed to copy image:', copyError);
            setError('Failed to process selected image');
            return;
          }
        }

        console.log('[Gallery] Selected image path:', filePath);
        setIsLoading(true);
        setError(null);
        setResult(null);

        const assessment = await runSkinAssessment(filePath);
        setResult(assessment);
        if (!assessment.success && assessment.error) {
          setError(assessment.error);
        }
      }
    } catch (err) {
      console.error('[Gallery] Assessment failed:', err);
      const errorMessage =
        err instanceof Error ? err.message : 'Failed to analyze selected image';
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const toggleTorch = () => {
    if (canUseTorch) {
      setIsTorchEnabled((prev) => !prev);
    }
  };

  const flipCamera = () => {
    setIsTorchEnabled(false);
    setIsCameraFront((prev) => !prev);
  };

  const resetAssessment = () => {
    setResult(null);
    setError(null);
  };

  // 1. Permission Denied View
  if (!hasPermission) {
    return (
      <View
        style={[
          styles.container,
          {
            paddingTop: insets.top + 20,
            paddingBottom: insets.bottom + 80,
            paddingHorizontal: 24,
            justifyContent: 'center',
            alignItems: 'center',
          },
        ]}
      >
        <View style={styles.permissionCard}>
          <Ionicons name="camera-outline" size={56} color="#49CBEB" />
          <Text style={styles.permissionTitle}>Camera Access Required</Text>
          <Text style={styles.permissionSubtitle}>
            Project Varna requires camera permission to capture skin lesions and
            run on-device clinical assessment.
          </Text>
          <TouchableOpacity
            onPress={requestPermission}
            style={styles.primaryButton}
            activeOpacity={0.8}
          >
            <Text style={styles.primaryButtonText}>Grant Camera Permission</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // 2. Camera Device Not Available (e.g. Simulator)
  if (!device) {
    return (
      <View
        style={[
          styles.container,
          {
            paddingTop: insets.top + 20,
            paddingBottom: insets.bottom + 80,
            paddingHorizontal: 24,
            justifyContent: 'center',
            alignItems: 'center',
          },
        ]}
      >
        <View style={styles.permissionCard}>
          <Ionicons name="alert-circle-outline" size={56} color="#F59E0B" />
          <Text style={styles.permissionTitle}>No Camera Detected</Text>
          <Text style={styles.permissionSubtitle}>
            No camera device is available on this environment. You can test the
            assessment pipeline by uploading an image from your gallery.
          </Text>
          <TouchableOpacity
            onPress={handleGalleryUpload}
            style={styles.primaryButton}
            activeOpacity={0.8}
          >
            <Ionicons name="images-outline" size={20} color="#FFFFFF" />
            <Text style={[styles.primaryButtonText, { marginLeft: 8 }]}>
              Upload from Gallery
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const riskLevel = result?.riskAssessment?.riskLevel;

  return (
    <View style={styles.container}>
      {/* 1. Camera Viewport */}
      <View style={StyleSheet.absoluteFill}>
        <Camera
          style={StyleSheet.absoluteFill}
          device={device as CameraDevice}
          isActive={hasPermission}
          outputs={[photoOutput]}
          torchMode={isTorchEnabled ? 'on' : 'off'}
        />
      </View>

      {/* 2. Top Navigation & Quick Controls Header */}
      <View
        style={[
          styles.topBar,
          {
            paddingTop: insets.top + (Platform.OS === 'android' ? 12 : 8),
          },
        ]}
      >
        <View style={styles.topBarLeft}>
          <Text style={styles.appTitle}>Varna</Text>
          <View style={styles.onlineDot} />
        </View>

        <View style={styles.topControls}>
          {canUseTorch && (
            <TouchableOpacity
              onPress={toggleTorch}
              style={[
                styles.controlButton,
                isTorchEnabled && styles.controlButtonActive,
              ]}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons
                name={isTorchEnabled ? 'flash' : 'flash-outline'}
                size={20}
                color={isTorchEnabled ? '#191C1D' : '#FFFFFF'}
              />
            </TouchableOpacity>
          )}

          <TouchableOpacity
            onPress={flipCamera}
            style={styles.controlButton}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="camera-reverse-outline" size={22} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>

      {/* 3. Center Guide Reticle / Framing Target */}
      <View style={styles.centerGuideContainer} pointerEvents="none">
        <View style={styles.frame}>
          {/* Corner Guides */}
          <View style={[styles.corner, styles.cornerTL]} />
          <View style={[styles.corner, styles.cornerTR]} />
          <View style={[styles.corner, styles.cornerBL]} />
          <View style={[styles.corner, styles.cornerBR]} />

          {/* Center Target Dot */}
          <View style={styles.crosshairDot} />
        </View>
        <Text style={styles.guideInstruction}>
          Position skin lesion within the frame
        </Text>
      </View>

      {/* 4. Loading Overlay (during inference) */}
      {isLoading && (
        <View style={styles.loadingOverlay}>
          <View style={styles.loadingCard}>
            <ActivityIndicator size="large" color="#49CBEB" />
            <Text style={styles.loadingTitle}>Analyzing Lesion...</Text>
            <Text style={styles.loadingSubtitle}>
              Running gatekeeper validation and neural inference
            </Text>
          </View>
        </View>
      )}

      {/* 5. Result Display Modal / Card */}
      {result && !isLoading && (
        <View style={[styles.modalBackdrop, { paddingBottom: Math.max(insets.bottom + 90, 100) }]}>
          <View style={styles.resultCard}>
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: 8 }}
            >
              {/* Header Badge */}
              <View style={styles.resultHeader}>
                <View
                  style={[
                    styles.riskBadge,
                    riskLevel === 'high'
                      ? styles.riskBadgeHigh
                      : riskLevel === 'uncertain'
                      ? styles.riskBadgeUncertain
                      : styles.riskBadgeLow,
                  ]}
                >
                  <Ionicons
                    name={
                      riskLevel === 'high'
                        ? 'warning'
                        : riskLevel === 'uncertain'
                        ? 'alert-circle'
                        : 'checkmark-circle'
                    }
                    size={16}
                    color="#FFFFFF"
                  />
                  <Text style={styles.riskBadgeText}>
                    {result.success && riskLevel
                      ? `${riskLevel.toUpperCase()} RISK`
                      : 'VALIDATION REJECTED'}
                  </Text>
                </View>

                {result.processingTimeMs != null && (
                  <Text style={styles.latencyText}>
                    {result.processingTimeMs}ms
                  </Text>
                )}
              </View>

              {/* Assessment Message / Content */}
              {result.success ? (
                <>
                  {result.modelOutput?.topClass &&
                    result.modelOutput.topConfidence >= RISK_CONFIDENCE_THRESHOLD && (
                    <View style={styles.classRow}>
                      <Text style={styles.classLabel}>Prediction:</Text>
                      <Text style={styles.className}>
                        {result.modelOutput.topClass} (
                        {formatProbability(result.modelOutput.topConfidence)})
                      </Text>
                    </View>
                  )}

                  <Text style={styles.riskMessage}>
                    {result.riskAssessment?.message}
                  </Text>
                </>
              ) : (
                <View style={styles.rejectionContainer}>
                  <Text style={styles.rejectionTitle}>Gatekeeper Note</Text>
                  <Text style={styles.rejectionMessage}>
                    {result.error ||
                      'The captured image did not pass quality validation. Please ensure good lighting and clear focus.'}
                  </Text>
                </View>
              )}

              {/* Action Button */}
              <TouchableOpacity
                onPress={resetAssessment}
                style={styles.retakeButton}
                activeOpacity={0.8}
              >
                <Ionicons name="refresh-outline" size={18} color="#FFFFFF" />
                <Text style={styles.retakeButtonText}>Scan Another</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      )}

      {/* 6. Error Banner (if error outside result modal) */}
      {error && !result && !isLoading && (
        <View
          style={[
            styles.errorBanner,
            { bottom: Math.max(insets.bottom + 100, 110) },
          ]}
        >
          <Ionicons name="alert-circle" size={20} color="#EF4444" />
          <Text style={styles.errorBannerText}>{error}</Text>
          <TouchableOpacity onPress={() => setError(null)}>
            <Ionicons name="close" size={18} color="#9CA3AF" />
          </TouchableOpacity>
        </View>
      )}

      {/* 7. Bottom Shutter & Action Controls */}
      {!result && !isLoading && (
        <View
          style={[
            styles.bottomBar,
            {
              paddingBottom: Math.max(insets.bottom + 85, 95),
            },
          ]}
        >
          {/* Gallery Button */}
          <TouchableOpacity
            onPress={handleGalleryUpload}
            style={styles.galleryButton}
            disabled={isLoading}
            activeOpacity={0.7}
          >
            <Ionicons name="images-outline" size={22} color="#FFFFFF" />
            <Text style={styles.galleryButtonText}>Gallery</Text>
          </TouchableOpacity>

          {/* Capture Shutter Button */}
          <TouchableOpacity
            onPress={handleCapture}
            style={styles.shutterOuter}
            disabled={isLoading}
            activeOpacity={0.85}
          >
            <View style={styles.shutterInner}>
              <Ionicons name="scan" size={28} color="#191C1D" />
            </View>
          </TouchableOpacity>

          {/* Placeholder for symmetric balance */}
          <View style={{ width: 64 }} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  permissionCard: {
    backgroundColor: '#1E1E1E',
    borderRadius: 20,
    padding: 28,
    alignItems: 'center',
    width: '100%',
    maxWidth: 360,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  permissionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
    marginTop: 16,
    textAlign: 'center',
  },
  permissionSubtitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.7)',
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
    marginBottom: 24,
  },
  primaryButton: {
    backgroundColor: '#49CBEB',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  primaryButtonText: {
    color: '#191C1D',
    fontSize: 15,
    fontWeight: '600',
  },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 12,
    zIndex: 10,
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
  },
  topBarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  appTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  onlineDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#49CBEB',
    marginLeft: 6,
  },
  topControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  controlButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlButtonActive: {
    backgroundColor: '#49CBEB',
    borderColor: '#49CBEB',
  },
  centerGuideContainer: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
  },
  frame: {
    width: FRAME_SIZE,
    height: FRAME_SIZE,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(73, 203, 235, 0.3)',
    backgroundColor: 'transparent',
  },
  corner: {
    position: 'absolute',
    width: 24,
    height: 24,
    borderColor: '#49CBEB',
  },
  cornerTL: {
    top: -2,
    left: -2,
    borderTopWidth: 3,
    borderLeftWidth: 3,
    borderTopLeftRadius: 16,
  },
  cornerTR: {
    top: -2,
    right: -2,
    borderTopWidth: 3,
    borderRightWidth: 3,
    borderTopRightRadius: 16,
  },
  cornerBL: {
    bottom: -2,
    left: -2,
    borderBottomWidth: 3,
    borderLeftWidth: 3,
    borderBottomLeftRadius: 16,
  },
  cornerBR: {
    bottom: -2,
    right: -2,
    borderBottomWidth: 3,
    borderRightWidth: 3,
    borderBottomRightRadius: 16,
  },
  crosshairDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(73, 203, 235, 0.6)',
  },
  guideInstruction: {
    color: 'rgba(255, 255, 255, 0.85)',
    fontSize: 13,
    fontWeight: '500',
    marginTop: 18,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    overflow: 'hidden',
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 20,
    paddingHorizontal: 24,
  },
  loadingCard: {
    backgroundColor: '#1E1E1E',
    borderRadius: 18,
    padding: 24,
    alignItems: 'center',
    width: '100%',
    maxWidth: 320,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  loadingTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: '#FFFFFF',
    marginTop: 16,
  },
  loadingSubtitle: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.65)',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'flex-end',
    paddingHorizontal: 16,
    zIndex: 20,
  },
  resultCard: {
    backgroundColor: '#1E1E1E',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    maxHeight: '80%',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -4 },
        shadowOpacity: 0.3,
        shadowRadius: 12,
      },
      android: {
        elevation: 8,
      },
    }),
  },
  resultHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  riskBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  riskBadgeHigh: {
    backgroundColor: '#DC2626',
  },
  riskBadgeUncertain: {
    backgroundColor: '#D97706',
  },
  riskBadgeLow: {
    backgroundColor: '#16A34A',
  },
  riskBadgeText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  latencyText: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: 12,
  },
  classRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    padding: 10,
    borderRadius: 8,
  },
  classLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.7)',
    marginRight: 6,
  },
  className: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  riskMessage: {
    fontSize: 14,
    lineHeight: 20,
    color: 'rgba(255, 255, 255, 0.9)',
    marginBottom: 16,
  },
  rejectionContainer: {
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
  },
  rejectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#EF4444',
    marginBottom: 4,
  },
  rejectionMessage: {
    fontSize: 13,
    lineHeight: 18,
    color: 'rgba(255, 255, 255, 0.8)',
  },
  retakeButton: {
    backgroundColor: '#374151',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 10,
    gap: 6,
    marginTop: 4,
  },
  retakeButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  errorBanner: {
    position: 'absolute',
    left: 20,
    right: 20,
    backgroundColor: '#1E1E1E',
    borderWidth: 1,
    borderColor: '#EF4444',
    borderRadius: 12,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    zIndex: 15,
  },
  errorBannerText: {
    color: '#FFFFFF',
    fontSize: 13,
    flex: 1,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 24,
    zIndex: 10,
  },
  galleryButton: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 64,
  },
  galleryButtonText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '500',
    marginTop: 4,
  },
  shutterOuter: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  shutterInner: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#49CBEB',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
