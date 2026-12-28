import { Ionicons } from '@expo/vector-icons'
import React from 'react'
import {
  Modal,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'

export interface HelpModalProps {
  visible: boolean
  onClose: () => void
}

export function HelpModal({ visible, onClose }: HelpModalProps) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View className="flex-1 bg-[rgba(0,0,0,0.45)] justify-end">
        <View className="bg-white rounded-t-card-2xl p-6">
          <View className="flex-row justify-between items-center mb-5">
            <Text className="text-text-primary font-body-semibold text-title-sm">Help & Support</Text>
            <TouchableOpacity onPress={onClose} accessibilityLabel="Close modal">
              <Ionicons name="close" size={24} color="#191C1D" />
            </TouchableOpacity>
          </View>

          <ScrollView style={{ maxHeight: 320 }} showsVerticalScrollIndicator={false}>
            <Text className="text-text-primary font-body-semibold text-sm mt-3 mb-1">Medical Disclaimer</Text>
            <Text className="text-text-secondary font-body text-disclaimer leading-[18px] mb-2">
              Project Varna is an early-stage assistive screening tool. It does NOT provide a medical diagnosis, medical advice, or treatment plans. Any suspicious or changing lesion should always be evaluated in person by a certified dermatologist.
            </Text>

            <Text className="text-text-primary font-body-semibold text-sm mt-3 mb-1">How does scanning work?</Text>
            <Text className="text-text-secondary font-body text-disclaimer leading-[18px] mb-2">
              A three-tier gatekeeper validates skin coverage, lighting, and edge structure before on-device TensorFlow Lite inference classifies the lesion into 8 categories.
            </Text>

            <Text className="text-text-primary font-body-semibold text-sm mt-3 mb-1">Does the app require internet?</Text>
            <Text className="text-text-secondary font-body text-disclaimer leading-[18px] mb-2">
              No. Scanning, image analysis, gatekeeping, and local history persistence operate entirely offline.
            </Text>
          </ScrollView>

          <TouchableOpacity className="bg-text-primary rounded-full items-center py-3.5 mt-4" onPress={onClose}>
            <Text className="text-text-white font-body-semibold text-sm">Understood</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  )
}
