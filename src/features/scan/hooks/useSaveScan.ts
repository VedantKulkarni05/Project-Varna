import { useSession } from '@/src/context/SessionContext'
import type { SkinAssessmentResult } from '@/src/ml'
import { saveScanResult } from '@/src/storage'
import * as Haptics from 'expo-haptics'
import { useRouter } from 'expo-router'
import { useSQLiteContext } from 'expo-sqlite'
import { useCallback } from 'react'
import { Alert } from 'react-native'
import type { ScanWorkflow } from '../services/scanWorkflow'

export function useSaveScan(
  workflow: ScanWorkflow,
  result: SkinAssessmentResult | null,
  bodySite: string,
  symptomNotes: string,
) {
  const { activeOwnerId, isCurrentOwner } = useSession()
  const db = useSQLiteContext()
  const router = useRouter()

  return useCallback(async () => {
    if (!workflow.current()) return
    try {
      const status = result
        ? await workflow.save(uri => saveScanResult(db, uri, result, {
            ownerId: activeOwnerId,
            isCurrent: isCurrentOwner,
            bodySite: bodySite || null,
            symptomNotes: symptomNotes || null,
          }))
        : 'missing'
      if (!workflow.current()) return
      if (status === 'missing') {
        Alert.alert('Unable to save scan', 'Please retake the photo and try again.')
      } else if (status === 'saved') {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
        router.push('/(tabs)/history')
      }
    } catch {
      if (workflow.current()) Alert.alert('Unable to save scan', 'Your scan was not saved. Please try again.')
    }
  }, [workflow, db, result, router, activeOwnerId, bodySite, symptomNotes, isCurrentOwner])
}
