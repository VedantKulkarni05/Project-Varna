/**
 * Find a Dermatologist Screen — matches Find a Dermatologist.pdf design.
 *
 * Provides trustworthy guidance and accredited directory access without
 * fabricating fake doctors or fake booking calendars.
 *
 * Implements:
 *   • Location/zip code query guidance
 *   • Accredited medical directory links (AAD, Skin Cancer Foundation)
 *   • Preparation checklist for clinical skin examinations
 *   • Clear disclosure on offline status & Stage II clinic integration roadmap
 */

import { Ionicons } from '@expo/vector-icons'
import * as Haptics from 'expo-haptics'
import * as Linking from 'expo-linking'
import { useRouter } from 'expo-router'
import React, { useState } from 'react'
import {
  Alert,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

const SPECIALTY_CHIPS = [
  { label: 'Dermatologists', query: 'dermatologist' },
  { label: 'Skin Cancer Clinics', query: 'skin cancer clinic' },
  { label: 'Mohs Surgeons', query: 'mohs micrographic surgery' },
]

const DIRECTORIES = [
  {
    name: 'American Academy of Dermatology (AAD)',
    description: 'Search board-certified dermatologists by US zip code or city.',
    url: 'https://find-a-derm.aad.org/',
    icon: 'medkit-outline' as const,
  },
  {
    name: 'Skin Cancer Foundation Directory',
    description: 'Find dermatologists and Mohs micrographic surgeons nearby.',
    url: 'https://www.skincancer.org/treatment-resources/find-a-doctor/',
    icon: 'search-outline' as const,
  },
  {
    name: 'British Association of Dermatologists (BAD)',
    description: 'Official clinical directory for UK and international specialists.',
    url: 'https://www.bad.org.uk/',
    icon: 'globe-outline' as const,
  },
]

export default function FindDermatologistScreen() {
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const [query, setQuery] = useState('')

  const openMapsSearch = async (specialty: string = 'dermatologist', location?: string) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
    const targetQuery = location?.trim()
      ? `${specialty} in ${location.trim()}`
      : `${specialty} near me`

    const encoded = encodeURIComponent(targetQuery)

    const nativeUrl = Platform.select({
      android: `geo:0,0?q=${encoded}`,
      ios: `maps://?q=${encoded}`,
      default: `https://www.google.com/maps/search/${encoded}`,
    })
    const webFallbackUrl = `https://www.google.com/maps/search/${encoded}`

    try {
      const canOpen = await Linking.canOpenURL(nativeUrl)
      if (canOpen) {
        await Linking.openURL(nativeUrl)
        return
      }
    } catch {
      // Fallback to web link
    }

    try {
      await Linking.openURL(webFallbackUrl)
    } catch {
      Alert.alert('Map Search', `Could not open maps. Search online for:\n${targetQuery}`)
    }
  }

  const handleSearch = () => {
    if (!query.trim()) {
      openMapsSearch('dermatologist')
      return
    }
    openMapsSearch('dermatologist', query)
  }

  const openUrl = async (url: string) => {
    try {
      const supported = await Linking.canOpenURL(url)
      if (supported) {
        await Linking.openURL(url)
      } else {
        Alert.alert('External Link', `Visit the directory at:\n${url}`)
      }
    } catch {
      Alert.alert('External Link', `Visit the directory at:\n${url}`)
    }
  }

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      {/* Header */}
      <View className="flex-row items-center justify-between px-4 py-3">
        <TouchableOpacity
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
          className="w-9 h-9 justify-center"
          accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={24} color="#191C1D" />
        </TouchableOpacity>
        <Text className="text-text-primary font-body-semibold text-title-sm">Find a Dermatologist</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingBottom: Math.max(insets.bottom + 40, 60),
        }}
      >
        <Text className="text-text-secondary font-body text-sublabel leading-[19px] mb-4">
          Connect with certified specialists and skin cancer clinics for a clinical examination.
        </Text>

        {/* 1 · One-Tap GPS Near-Me Action */}
        <TouchableOpacity
          className="bg-dark-background rounded-card p-4 flex-row items-center gap-3.5 mb-4"
          onPress={() => openMapsSearch('dermatologist and skin cancer clinic')}
          activeOpacity={0.85}
        >
          <View className="w-11 h-11 rounded-full bg-[rgba(73,203,235,0.2)] items-center justify-center">
            <Ionicons name="navigate-circle" size={28} color="#49CBEB" />
          </View>
          <View className="flex-1">
            <Text className="text-text-white font-body-semibold text-sm mb-0.5">Find Dermatologists Near Me</Text>
            <Text className="text-[rgba(255,255,255,0.75)] font-body text-caption leading-[15px]">
              Open Google Maps to view nearby clinics, ratings, distances, and driving directions.
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color="#728085" />
        </TouchableOpacity>

        {/* 2 · Custom Location / Zip Code Search Bar */}
        <View className="flex-row gap-2.5 mb-4">
          <View className="flex-1 flex-row items-center bg-surface rounded-card-md border border-border px-3.5 h-12 gap-2">
            <Ionicons name="search" size={18} color="#728085" />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search by city, state, or zip code..."
              placeholderTextColor="#8A989D"
              className="flex-1 text-text-primary font-body text-sm"
              returnKeyType="search"
              onSubmitEditing={handleSearch}
            />
            {query.length > 0 && (
              <TouchableOpacity onPress={() => setQuery('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Ionicons name="close-circle" size={18} color="#8A989D" />
              </TouchableOpacity>
            )}
          </View>
          <TouchableOpacity className="bg-text-primary rounded-card-md justify-center items-center px-4 h-12" onPress={handleSearch} activeOpacity={0.85}>
            <Text className="text-text-white font-body-semibold text-sublabel">Search</Text>
          </TouchableOpacity>
        </View>

        {/* 3 · Specialty Quick Filter Chips */}
        <View className="flex-row flex-wrap gap-2 mb-4">
          {SPECIALTY_CHIPS.map((chip) => (
            <TouchableOpacity
              key={chip.label}
              className="flex-row items-center gap-1.5 bg-surface px-3 py-1.5 rounded-full border border-border"
              onPress={() => openMapsSearch(chip.query, query)}
              activeOpacity={0.8}
            >
              <Ionicons name="medical-outline" size={13} color="#087C94" />
              <Text className="text-text-primary font-body-semibold text-caption">{chip.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Honest Disclosure Notice */}
        <View className="flex-row items-start gap-2.5 bg-surface-tint rounded-card-md p-3.5 mb-5">
          <Ionicons name="information-circle" size={20} color="#00687B" />
          <Text className="flex-1 text-text-link font-body text-disclaimer leading-[18px]">
            Direct in-app booking and provider APIs will connect to certified health networks in Stage II. Below are official accredited physician registries for immediate consultation.
          </Text>
        </View>

        {/* Directory Resources */}
        <Text className="text-text-primary font-body-semibold text-base mb-3">Official Specialist Registries</Text>
        <View className="gap-3 mb-6">
          {DIRECTORIES.map((item, idx) => (
            <TouchableOpacity
              key={idx}
              className="flex-row items-center bg-background rounded-card border border-border p-4 gap-3"
              onPress={() => openUrl(item.url)}
              activeOpacity={0.8}
            >
              <View className="w-10 h-10 rounded-full bg-primary-light items-center justify-center">
                <Ionicons name={item.icon} size={22} color="#00687B" />
              </View>
              <View className="flex-1">
                <Text className="text-text-primary font-body-semibold text-sm mb-0.5">{item.name}</Text>
                <Text className="text-text-muted font-body text-disclaimer leading-4">{item.description}</Text>
              </View>
              <Ionicons name="open-outline" size={18} color="#00687B" />
            </TouchableOpacity>
          ))}
        </View>

        {/* Checklist */}
        <View className="bg-[#F7FAF9] rounded-card-lg border border-border-subtle p-4.5">
          <Text className="text-text-primary font-body-semibold text-[15px] mb-1">Preparing for Your Visit</Text>
          <Text className="text-text-secondary font-body text-disclaimer leading-[17px] mb-3">
            To assist your dermatologist during your clinical examination:
          </Text>
          <View className="flex-row items-start gap-2.5 mb-2">
            <Ionicons name="checkmark-circle-outline" size={18} color="#168447" />
            <Text className="flex-1 text-text-secondary-alt font-body text-disclaimer leading-[17px]">
              Keep a timeline of when the spot first appeared and any changes.
            </Text>
          </View>
          <View className="flex-row items-start gap-2.5 mb-2">
            <Ionicons name="checkmark-circle-outline" size={18} color="#168447" />
            <Text className="flex-1 text-text-secondary-alt font-body text-disclaimer leading-[17px]">
              Note if the lesion itches, oozes, bleeds, or has crusting.
            </Text>
          </View>
          <View className="flex-row items-start gap-2.5 mb-2">
            <Ionicons name="checkmark-circle-outline" size={18} color="#168447" />
            <Text className="flex-1 text-text-secondary-alt font-body text-disclaimer leading-[17px]">
              Share saved scan photos from your Varna history with your doctor.
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  )
}
