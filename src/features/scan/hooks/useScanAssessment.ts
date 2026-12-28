import { useSession } from '@/src/context/SessionContext'
import { runSkinAssessment, type SkinAssessmentResult } from '@/src/ml'
import { cropToScanGuide } from '@/src/ml/scanImage'
import { removeTemporaryScanFile } from '@/src/storage/photos/scanFiles'
import * as ImagePicker from 'expo-image-picker'
import { useEffect, useState } from 'react'
import { Alert } from 'react-native'
import { createScanWorkflow } from '../services/scanWorkflow'

export function useScanAssessment() {
  const { isCurrentOwner } = useSession()
  const [result, setResult] = useState<SkinAssessmentResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [isCapturing, setIsCapturing] = useState(false)

  // ownerScreen remounts this hook for each owner session.
  const [workflow] = useState(() => createScanWorkflow({
    isCurrentOwner,
    crop: cropToScanGuide,
    assess: runSkinAssessment,
    remove: removeTemporaryScanFile,
    setCapturing: setIsCapturing,
    setLoading: setIsLoading,
    setSaving: setIsSaving,
    setResult,
    setError,
  }))
  useEffect(() => workflow.mount(), [workflow])

  const runImageInput = async (getFile: () => Promise<string | undefined>, failure: string) => {
    try {
      await workflow.capture(getFile)
    } catch {
      if (workflow.current()) Alert.alert(failure, 'Please try again.')
    }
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

  return {
    result, error, isLoading, isSaving, isCapturing, workflow,
    runImageInput, handleGalleryUpload, resetAssessment: workflow.reset,
  }
}
