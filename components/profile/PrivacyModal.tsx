import { SyncControls } from './SyncControls'
import { useSync } from '@/src/sync/SyncProvider'
import { useSession } from '@/src/context/SessionContext'
import { Ionicons } from '@expo/vector-icons'
import React from 'react'
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'

export interface PrivacyModalProps {
  visible: boolean
  onClose: () => void
  isExporting: boolean
  isDeleting: boolean
  pendingCleanup: number
  onRetryCleanup: () => void
  onExportData: () => void
  onDeleteAllData: () => void
}

export function PrivacyModal({
  visible,
  onClose,
  isExporting,
  isDeleting,
  pendingCleanup,
  onRetryCleanup,
  onExportData,
  onDeleteAllData,
}: PrivacyModalProps) {
  const sync = useSync()
  const { isSignedIn } = useSession()
  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View className="flex-1 bg-[rgba(0,0,0,0.45)] justify-end">
        <ScrollView className="bg-white rounded-t-card-2xl max-h-[90%] grow-0" contentContainerClassName="p-6">
          <View className="flex-row justify-between items-center mb-5">
            <Text className="text-text-primary font-body-semibold text-title-sm">Privacy & Security</Text>
            <TouchableOpacity onPress={onClose} accessibilityLabel="Close modal">
              <Ionicons name="close" size={24} color="#191C1D" />
            </TouchableOpacity>
          </View>

          <View className="flex-row items-start gap-2.5 bg-surface-tint rounded-card-sm p-3 mb-4">
            <Ionicons name="lock-closed" size={20} color="#00687B" />
            <Text className="flex-1 text-text-link font-body text-disclaimer leading-[18px]">
              Project Varna processes your images and performs ML inference 100% on this device. Your photos are never sent to external cloud servers.
            </Text>
          </View>

          <SyncControls />
          <TouchableOpacity
            className="flex-row items-center bg-surface border border-border rounded-card-md p-3.5 mb-3 gap-3"
            onPress={onExportData}
            disabled={isExporting}
          >
            {isExporting ? (
              <ActivityIndicator color="#191C1D" />
            ) : (
              <>
                <Ionicons name="download-outline" size={20} color="#191C1D" />
                <View className="flex-1">
                  <Text className="text-text-primary font-body-semibold text-sm mb-0.5">Export My Data</Text>
                  <Text className="text-text-muted font-body text-caption leading-[15px]">
                    Save or share all scan records and notes as a JSON file on your device.
                  </Text>
                </View>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            className="flex-row items-center border border-danger-border bg-danger-bg rounded-card-md p-3.5 mb-3 gap-3"
            onPress={onDeleteAllData}
            disabled={isDeleting}
          >
            {isDeleting ? (
              <ActivityIndicator color="#C62828" />
            ) : (
              <>
                <Ionicons name="trash-outline" size={20} color="#C62828" />
                <View className="flex-1">
                  <Text className="text-danger font-body-semibold text-sm mb-0.5">
                    Delete All My Data
                  </Text>
                  <Text className="text-text-muted font-body text-caption leading-[15px]">
                    {sync && isSignedIn ? 'Erase all Varna data for this account on every device and turn off sync.' : 'Permanently wipes all SQLite scan history and photo files.'}
                  </Text>
                </View>
              </>
            )}
          </TouchableOpacity>

          {pendingCleanup > 0 && (
            <TouchableOpacity
              accessibilityRole="button"
              onPress={onRetryCleanup}
              disabled={isDeleting}
              className="mb-3 rounded-card-md bg-surface-tint p-3"
            >
              <Text className="font-body-semibold text-primary">Cleanup pending · Retry</Text>
              <Text className="font-body text-text-secondary">Some local files or alerts still need to be removed.</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity className="bg-text-primary rounded-full items-center py-3.5 mt-4" onPress={onClose}>
            <Text className="text-text-white font-body-semibold text-sm">Close</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    </Modal>
  )
}
