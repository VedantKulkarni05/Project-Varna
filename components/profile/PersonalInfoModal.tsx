import { Ionicons } from '@expo/vector-icons'
import React, { useEffect, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  Modal,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'

export interface PersonalInfoModalProps {
  visible: boolean
  onClose: () => void
  isSignedIn: boolean
  displayName: string
  displayEmail: string
  userId?: string | null
  username?: string | null
  initialName: string
  onSaveName: (newName: string) => Promise<void>
}

export function PersonalInfoModal({
  visible,
  onClose,
  isSignedIn,
  displayName,
  displayEmail,
  userId,
  username,
  initialName,
  onSaveName,
}: PersonalInfoModalProps) {
  const [isEditingName, setIsEditingName] = useState(false)
  const [nameInput, setNameInput] = useState(initialName)
  const [isSavingName, setIsSavingName] = useState(false)

  useEffect(() => {
    if (visible) {
      setNameInput(initialName)
      setIsEditingName(false)
    }
  }, [visible, initialName])

  const handleSave = async () => {
    const trimmed = nameInput.trim()
    if (!trimmed) {
      Alert.alert('Invalid Name', 'Please enter your name.')
      return
    }
    setIsSavingName(true)
    try {
      await onSaveName(trimmed)
      setIsEditingName(false)
    } catch {
      // Error alert handled by caller or fallback
    } finally {
      setIsSavingName(false)
    }
  }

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
            <Text className="text-text-primary font-body-semibold text-title-sm">Personal Information</Text>
            <TouchableOpacity onPress={onClose} accessibilityLabel="Close modal">
              <Ionicons name="close" size={24} color="#191C1D" />
            </TouchableOpacity>
          </View>

          <View className="flex-row justify-between py-3 border-b border-surface-alt">
            <Text className="text-text-muted font-body text-sublabel">Account Status</Text>
            <Text className="text-text-primary font-body-semibold text-sublabel max-w-[55%] text-right">
              {isSignedIn ? 'Registered Account' : 'Guest (Local Only)'}
            </Text>
          </View>

          {isSignedIn && !isEditingName && (
            <View className="flex-row justify-between py-3 border-b border-surface-alt">
              <Text className="text-text-muted font-body text-sublabel">Full Name</Text>
              <View className="flex-row items-center">
                <Text className="text-text-primary font-body-semibold text-sublabel max-w-[55%] text-right" numberOfLines={1}>
                  {displayName}
                </Text>
                <TouchableOpacity
                  className="px-2 py-0.5 rounded-lg bg-surface-tint ml-1.5"
                  onPress={() => setIsEditingName(true)}
                  activeOpacity={0.7}
                  accessibilityLabel="Edit full name"
                >
                  <Text className="font-body-semibold text-xs text-text-link">Edit</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {isSignedIn && isEditingName && (
            <View className="py-2.5 border-b border-surface-alt">
              <Text className="text-text-muted font-body text-sublabel">Full Name</Text>
              <TextInput
                value={nameInput}
                onChangeText={setNameInput}
                placeholder="Enter full name"
                placeholderTextColor="#8A989D"
                autoCapitalize="words"
                autoFocus
                className="border border-border-subtle rounded-card-sm bg-[#F7FAF9] px-3 py-2 font-body text-sm text-text-primary mt-1.5"
              />
              <View className="flex-row justify-end gap-2 mt-2">
                <TouchableOpacity
                  className="bg-surface-alt rounded-lg px-3 py-1.5"
                  onPress={() => {
                    setNameInput(initialName)
                    setIsEditingName(false)
                  }}
                  disabled={isSavingName}
                >
                  <Text className="text-text-secondary font-body text-xs">Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  className="bg-text-link rounded-lg px-3.5 py-1.5"
                  onPress={handleSave}
                  disabled={isSavingName}
                >
                  {isSavingName ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text className="text-white font-body-semibold text-xs">Save</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          )}

          {username ? (
            <View className="flex-row justify-between py-3 border-b border-surface-alt">
              <Text className="text-text-muted font-body text-sublabel">Username</Text>
              <Text className="text-text-primary font-body-semibold text-sublabel max-w-[55%] text-right">@{username}</Text>
            </View>
          ) : null}
          <View className="flex-row justify-between py-3 border-b border-surface-alt">
            <Text className="text-text-muted font-body text-sublabel">User Identifier</Text>
            <Text className="text-text-primary font-body-semibold text-sublabel max-w-[55%] text-right" numberOfLines={1}>
              {userId || 'Local Guest Session'}
            </Text>
          </View>
          <View className="flex-row justify-between py-3 border-b border-surface-alt">
            <Text className="text-text-muted font-body text-sublabel">Email</Text>
            <Text className="text-text-primary font-body-semibold text-sublabel max-w-[55%] text-right">{displayEmail}</Text>
          </View>
          <View className="flex-row justify-between py-3 border-b border-surface-alt">
            <Text className="text-text-muted font-body text-sublabel">Storage Mode</Text>
            <Text className="text-text-primary font-body-semibold text-sublabel max-w-[55%] text-right">Offline SQLite Sandbox</Text>
          </View>

          <TouchableOpacity className="bg-text-primary rounded-full items-center py-3.5 mt-4" onPress={onClose}>
            <Text className="text-text-white font-body-semibold text-sm">Done</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  )
}
