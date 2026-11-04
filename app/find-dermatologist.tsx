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

import { findDermatologistStyles as styles } from '@/styles/findDermatologist.styles'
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
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
          style={styles.backButton}
          accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={24} color="#191C1D" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Find a Dermatologist</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: Math.max(insets.bottom + 40, 60) },
        ]}
      >
        <Text style={styles.subtitle}>
          Connect with certified specialists and skin cancer clinics for a clinical examination.
        </Text>

        {/* 1 · One-Tap GPS Near-Me Action */}
        <TouchableOpacity
          style={styles.gpsCard}
          onPress={() => openMapsSearch('dermatologist and skin cancer clinic')}
          activeOpacity={0.85}
        >
          <View style={styles.gpsIconWrap}>
            <Ionicons name="navigate-circle" size={28} color="#49CBEB" />
          </View>
          <View style={styles.gpsCopy}>
            <Text style={styles.gpsTitle}>Find Dermatologists Near Me</Text>
            <Text style={styles.gpsSubtitle}>
              Open Google Maps to view nearby clinics, ratings, distances, and driving directions.
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color="#728085" />
        </TouchableOpacity>

        {/* 2 · Custom Location / Zip Code Search Bar */}
        <View style={styles.searchContainer}>
          <View style={styles.searchInputWrap}>
            <Ionicons name="search" size={18} color="#728085" />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search by city, state, or zip code..."
              placeholderTextColor="#8A989D"
              style={styles.searchInput}
              returnKeyType="search"
              onSubmitEditing={handleSearch}
            />
            {query.length > 0 && (
              <TouchableOpacity onPress={() => setQuery('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Ionicons name="close-circle" size={18} color="#8A989D" />
              </TouchableOpacity>
            )}
          </View>
          <TouchableOpacity style={styles.searchButton} onPress={handleSearch} activeOpacity={0.85}>
            <Text style={styles.searchButtonText}>Search</Text>
          </TouchableOpacity>
        </View>

        {/* 3 · Specialty Quick Filter Chips */}
        <View style={styles.filterChipsRow}>
          {SPECIALTY_CHIPS.map((chip) => (
            <TouchableOpacity
              key={chip.label}
              style={styles.filterChip}
              onPress={() => openMapsSearch(chip.query, query)}
              activeOpacity={0.8}
            >
              <Ionicons name="medical-outline" size={13} color="#087C94" />
              <Text style={styles.filterChipText}>{chip.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Honest Disclosure Notice */}
        <View style={styles.noticeCard}>
          <Ionicons name="information-circle" size={20} color="#00687B" />
          <Text style={styles.noticeText}>
            Direct in-app booking and provider APIs will connect to certified health networks in Stage II. Below are official accredited physician registries for immediate consultation.
          </Text>
        </View>

        {/* Directory Resources */}
        <Text style={styles.sectionHeading}>Official Specialist Registries</Text>
        <View style={styles.directoryList}>
          {DIRECTORIES.map((item, idx) => (
            <TouchableOpacity
              key={idx}
              style={styles.directoryCard}
              onPress={() => openUrl(item.url)}
              activeOpacity={0.8}
            >
              <View style={styles.directoryIconWrap}>
                <Ionicons name={item.icon} size={22} color="#00687B" />
              </View>
              <View style={styles.directoryCopy}>
                <Text style={styles.directoryName}>{item.name}</Text>
                <Text style={styles.directoryDesc}>{item.description}</Text>
              </View>
              <Ionicons name="open-outline" size={18} color="#00687B" />
            </TouchableOpacity>
          ))}
        </View>

        {/* Checklist */}
        <View style={styles.checklistSection}>
          <Text style={styles.checklistTitle}>Preparing for Your Visit</Text>
          <Text style={styles.checklistIntro}>
            To assist your dermatologist during your clinical examination:
          </Text>
          <View style={styles.checkItem}>
            <Ionicons name="checkmark-circle-outline" size={18} color="#168447" />
            <Text style={styles.checkText}>
              Keep a timeline of when the spot first appeared and any changes.
            </Text>
          </View>
          <View style={styles.checkItem}>
            <Ionicons name="checkmark-circle-outline" size={18} color="#168447" />
            <Text style={styles.checkText}>
              Note if the lesion itches, oozes, bleeds, or has crusting.
            </Text>
          </View>
          <View style={styles.checkItem}>
            <Ionicons name="checkmark-circle-outline" size={18} color="#168447" />
            <Text style={styles.checkText}>
              Share saved scan photos from your Varna history with your doctor.
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  )
}


