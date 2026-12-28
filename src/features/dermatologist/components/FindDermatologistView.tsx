import { COLORS } from '@/src/theme/theme'
import { Ionicons } from '@expo/vector-icons'
import React, { useState } from 'react'
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import FinderResources from './FinderResources'

const SPECIALTIES = [
  { label: 'Skin cancer clinics', query: 'skin cancer clinic' },
  { label: 'Mohs surgeons', query: 'mohs micrographic surgery' },
]

interface FindDermatologistViewProps {
  onBack: () => void
  onMapsSearch: (specialty: string, location?: string) => void
  onOpenDirectory: (url: string) => void
}

export default function FindDermatologistView({
  onBack,
  onMapsSearch,
  onOpenDirectory,
}: FindDermatologistViewProps) {
  const insets = useSafeAreaInsets()
  const [query, setQuery] = useState('')
  const handleSearch = () => onMapsSearch('dermatologist', query)

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-background"
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={{ paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right }}
    >
      <View className="w-full max-w-xl self-center flex-row items-center justify-between px-5 py-2">
        <TouchableOpacity
          onPress={onBack}
          className="h-12 w-12 items-center justify-center rounded-full border border-border"
          accessibilityRole="button"
          accessibilityLabel="Go back"
          activeOpacity={0.6}
        >
          <Ionicons name="arrow-back" size={22} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <Text className="font-heading text-[26px] leading-9 text-text-primary">Varna</Text>
      </View>

      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
      >
        <View className="w-full max-w-xl self-center px-6">
          <View className="pt-6 pb-7">
            <Text accessibilityRole="header" className="font-heading-medium text-[40px] leading-[44px] text-text-primary">
              Find a dermatologist
            </Text>
            <Text className="mt-3 font-body text-sm leading-[22px] text-text-secondary">
              Find a clinic for an in-person skin examination.
            </Text>
          </View>

          <View className="rounded-[20px] bg-surface-tint p-5">
            <Text className="mb-3 font-body-semibold text-sm text-text-primary">
              City or postcode
            </Text>
            <View className="min-h-[56px] flex-row items-center rounded-card-sm border border-border-tag bg-background pl-3">
              <Ionicons name="location-outline" size={20} color={COLORS.textLink} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Enter a location"
                placeholderTextColor={COLORS.textSecondary}
                selectionColor={COLORS.primary}
                className="min-w-0 flex-1 px-2 py-4 font-body text-sm text-text-primary"
                accessibilityLabel="City or postcode"
                returnKeyType="search"
                autoCorrect={false}
                onSubmitEditing={handleSearch}
              />
              {query.length > 0 && (
                <TouchableOpacity
                  onPress={() => setQuery('')}
                  className="h-12 w-11 items-center justify-center"
                  accessibilityRole="button"
                  accessibilityLabel="Clear location"
                >
                  <Ionicons name="close" size={20} color={COLORS.textSecondary} />
                </TouchableOpacity>
              )}
            </View>
            <TouchableOpacity
              className="mt-3 min-h-[54px] flex-row items-center justify-center gap-3 rounded-card-sm bg-dark-background px-4 py-4"
              onPress={handleSearch}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityHint="Opens an external maps search. Leave the location empty to search nearby."
            >
              <Text className="shrink font-body-semibold text-sm text-white">Search in Maps</Text>
              <Ionicons name="arrow-forward" size={18} color={COLORS.white} />
            </TouchableOpacity>
            <Text className="mt-3 text-center font-body text-xs leading-[18px] text-text-secondary">
              View clinics and directions in your maps app.
            </Text>
          </View>

          <TouchableOpacity
            className="min-h-[56px] flex-row items-center justify-center gap-2 px-2 py-4"
            onPress={() => onMapsSearch('dermatologist and skin cancer clinic')}
            activeOpacity={0.6}
            accessibilityRole="button"
            accessibilityHint="Opens a near-me search in your maps app."
          >
            <Ionicons name="navigate-outline" size={18} color={COLORS.textLink} />
            <Text className="shrink font-body-semibold text-sm text-text-link">Find clinics near me</Text>
          </TouchableOpacity>

          <View className="mt-3 border-t border-border pt-5">
            <Text className="mb-2 font-body text-xs text-text-secondary">Other specialties</Text>
            {SPECIALTIES.map((specialty) => (
              <TouchableOpacity
                key={specialty.query}
                className="min-h-[48px] flex-row items-center justify-between gap-4 py-3"
                onPress={() => onMapsSearch(specialty.query, query)}
                activeOpacity={0.6}
                accessibilityRole="button"
                accessibilityHint="Opens Maps using the location entered above, or searches nearby if empty."
              >
                <Text className="flex-1 font-body-semibold text-sm text-text-primary">{specialty.label}</Text>
                <Ionicons name="arrow-forward" size={18} color={COLORS.textLink} />
              </TouchableOpacity>
            ))}
          </View>

          <FinderResources onOpenDirectory={onOpenDirectory} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}
