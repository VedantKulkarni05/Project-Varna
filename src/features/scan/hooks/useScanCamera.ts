import { useIsFocused } from '@react-navigation/native'
import * as Haptics from 'expo-haptics'
import { useEffect, useState } from 'react'
import { AppState } from 'react-native'
import { useCameraDevice, useCameraPermission, usePhotoOutput } from 'react-native-vision-camera'

export function useScanCamera(enabled: boolean, isCapturing: boolean) {
  const isFocused = useIsFocused()
  const [zoom, setZoom] = useState(1.0)
  const [isTorchOn, setIsTorchOn] = useState(false)
  const [appState, setAppState] = useState(AppState.currentState)
  const [readyDeviceId, setReadyDeviceId] = useState<string | null>(null)
  const [cameraPosition, setCameraPosition] = useState<'back' | 'front'>('back')

  const backDevice = useCameraDevice('back')
  const frontDevice = useCameraDevice('front')
  const device = cameraPosition === 'back' ? backDevice : frontDevice
  const { hasPermission, requestPermission } = useCameraPermission()
  const photoOutput = usePhotoOutput()
  const isCameraActive = hasPermission && isFocused && appState === 'active' && enabled
  const isCameraReady = isCameraActive && !!device && readyDeviceId === device.id

  useEffect(() => {
    const subscription = AppState.addEventListener('change', setAppState)
    return () => subscription.remove()
  }, [])

  useEffect(() => {
    if (!isCameraActive || !hasPermission) setReadyDeviceId(null)
  }, [isCameraActive, hasPermission])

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

  const takePhoto = async () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
    return (await photoOutput.capturePhotoToFile({}, {})).filePath
  }

  return {
    device, hasPermission, requestPermission, isCameraActive, isCameraReady,
    readyDeviceId, setReadyDeviceId, photoOutput, takePhoto,
    viewfinder: {
      isCameraAvailable: hasPermission && !!device,
      canUseTorch: isCameraReady && !isCapturing && !!device?.hasTorch,
      isTorchOn,
      onToggleTorch: handleToggleTorch,
      canSwitchCamera: isCameraReady && !isCapturing && !!backDevice && !!frontDevice,
      onSwitchCamera: handleSwitchCamera,
      zoom,
      canZoom: isCameraReady && !isCapturing && !!device && device.maxZoom >= 2,
      onZoomChange: handleZoomChange,
    },
  }
}
