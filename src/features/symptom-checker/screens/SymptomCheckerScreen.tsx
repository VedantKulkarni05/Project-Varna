/**
 * Symptom Checker Screen — matches Symptom Checker.pdf design.
 *
 * Provides structured pre-scan guidance and collects optional lesion context:
 *   • STEP 01: Body zone selection via interactive SVG anatomical silhouette
 *              (AnatomicalBodyMap component — Anterior & Posterior) + quick chips
 *   • STEP 02: Duration noticed (<1 week, 1-4 weeks, 1+ months)
 *   • STEP 03: Recent symptom changes (Growing, Bleeding, Itching, Color change, None)
 *   • CTA: "Analyse Symptoms + Scan" — routes to the Scan screen
 */

import AnatomicalBodyMap from '@/src/features/symptom-checker/components/AnatomicalBodyMap'
import { ownerScreen, useSession } from '@/src/context/SessionContext'
import { COLORS } from '@/src/theme/theme'
import { Ionicons } from '@expo/vector-icons'
import * as Haptics from 'expo-haptics'
import { useRouter } from 'expo-router'
import React, { useState } from 'react'
import {
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

const BODY_ZONES = [
  'Face / Neck',
  'Left Arm',
  'Right Arm',
  'Torso / Chest',
  'Upper Back',
  'Lower Back',
  'Leg',
  'Hand / Foot',
  'Other',
]

const DURATIONS = ['<1 week', '1-4 weeks', '1+ months']

const SYMPTOM_CHANGES = [
  'Growing',
  'Color change',
  'Bleeding',
  'Itching',
  'None',
]

const CHANGE_ICONS: Record<string, React.ComponentProps<typeof Ionicons>['name']> = {
  Growing: 'trending-up-outline',
  'Color change': 'color-palette-outline',
  Bleeding: 'water-outline',
  Itching: 'hand-left-outline',
  None: 'checkmark-circle-outline',
}

function SymptomCheckerScreen() {
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const { isCurrentOwner, setScanContext } = useSession()

  const [selectedZone, setSelectedZone] = useState<string>('')
  const [selectedDuration, setSelectedDuration] = useState<string>('')
  const [selectedChanges, setSelectedChanges] = useState<string[]>([])

  const toggleChange = (change: string) => {
    void Haptics.selectionAsync()
    if (change === 'None') {
      setSelectedChanges(['None'])
      return
    }
    setSelectedChanges((prev) => {
      const withoutNone = prev.filter((c) => c !== 'None')
      if (withoutNone.includes(change)) {
        return withoutNone.filter((c) => c !== change)
      }
      return [...withoutNone, change]
    })
  }

  const handleSelectZone = (zone: string) => {
    setSelectedZone(zone)
  }

  const handleProceedToScan = () => {
    if (!isCurrentOwner()) return
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
    const notesParts = [
      selectedDuration ? `Duration: ${selectedDuration}` : null,
      selectedChanges.length > 0 ? `Changes: ${selectedChanges.join(', ')}` : null,
    ].filter(Boolean)
    const notesString = notesParts.join(' | ')

    setScanContext({ bodySite: selectedZone, symptomNotes: notesString })
    router.push('/(tabs)/scan')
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
          <Ionicons name="arrow-back" size={24} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <Text className="text-primary font-heading text-[26px]">Varna</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerClassName="px-5"
        contentContainerStyle={{
          paddingBottom: Math.max(insets.bottom + 40, 60),
        }}
      >
        <Text className="text-text-primary font-body-semibold text-2xl mb-1.5 mt-2">Symptom Checker</Text>
        <Text className="text-text-secondary font-body text-[13px] leading-[19px] mb-5">
          Provide details about the lesion to help contextualize your scan results.
        </Text>

        {/* ── STEP 01 ─────────────────────────────────────────────────────── */}
        <View className="bg-surface rounded-[18px] border border-border p-4 mb-4">
          <Text className="text-primary font-body-semibold text-[10px] tracking-[0.8px] mb-1">STEP 01</Text>
          <Text className="text-text-primary font-body-semibold text-base mb-1">Where is the lesion?</Text>
          <Text className="text-text-muted font-body text-xs mb-3">
            Tap a region on the anatomical diagram or use the quick chips below:
          </Text>

          {/* Interactive SVG Anatomical Body Map */}
          <View
            className="bg-[#FAFCFD] rounded-2xl border border-[#E2EAED] py-4 px-2.5 mb-3.5 items-center shadow-sm"
            style={{
              shadowColor: '#49CBEB',
              shadowOffset: { width: 0, height: 1 },
              shadowOpacity: 0.06,
              shadowRadius: 6,
              elevation: 1,
            }}
          >
            <AnatomicalBodyMap
              selectedZone={selectedZone}
              onSelectZone={handleSelectZone}
            />
          </View>

          {/* Quick-select chip strip */}
          <View className="flex-row flex-wrap gap-2 mt-1.5">
            {BODY_ZONES.map((zone) => {
              const isSelected = selectedZone === zone
              return (
                <TouchableOpacity
                  key={zone}
                  className={`border rounded-full px-3.5 py-2 ${
                    isSelected
                      ? 'bg-primary border-primary'
                      : 'bg-background border-[#D8E2DF]'
                  }`}
                  onPress={() => {
                    void Haptics.selectionAsync()
                    setSelectedZone(zone)
                  }}
                  activeOpacity={0.8}
                >
                  <Text
                    className={`font-body-semibold text-xs ${
                      isSelected ? 'text-text-white' : 'text-[#3D494D]'
                    }`}
                  >
                    {zone}
                  </Text>
                </TouchableOpacity>
              )
            })}
          </View>
        </View>

        {/* ── STEP 02 ─────────────────────────────────────────────────────── */}
        <View className="bg-surface rounded-[18px] border border-border p-4 mb-4">
          <Text className="text-primary font-body-semibold text-[10px] tracking-[0.8px] mb-1">STEP 02</Text>
          <Text className="text-text-primary font-body-semibold text-base mb-1">How long have you noticed it?</Text>

          <View className="flex-row gap-2 mt-2.5">
            {DURATIONS.map((dur) => {
              const isSelected = selectedDuration === dur
              return (
                <TouchableOpacity
                  key={dur}
                  className={`flex-1 items-center border rounded-[14px] py-2.5 ${
                    isSelected
                      ? 'bg-primary border-primary'
                      : 'bg-background border-[#D8E2DF]'
                  }`}
                  onPress={() => {
                    void Haptics.selectionAsync()
                    setSelectedDuration(dur)
                  }}
                  activeOpacity={0.8}
                >
                  <Text
                    className={`font-body-semibold text-xs ${
                      isSelected ? 'text-text-white' : 'text-[#3D494D]'
                    }`}
                  >
                    {dur}
                  </Text>
                </TouchableOpacity>
              )
            })}
          </View>
        </View>

        {/* ── STEP 03 ─────────────────────────────────────────────────────── */}
        <View className="bg-surface rounded-[18px] border border-border p-4 mb-4">
          <Text className="text-primary font-body-semibold text-[10px] tracking-[0.8px] mb-1">STEP 03</Text>
          <Text className="text-text-primary font-body-semibold text-base mb-1">Any changes recently?</Text>
          <Text className="text-text-muted font-body text-xs mb-3">Select all that apply.</Text>

          <View className="flex-row flex-wrap gap-2 mt-2.5">
            {SYMPTOM_CHANGES.map((chg) => {
              const isSelected = selectedChanges.includes(chg)
              const iconName = CHANGE_ICONS[chg] ?? 'ellipse-outline'
              return (
                <TouchableOpacity
                  key={chg}
                  className={`flex-row items-center gap-1.5 rounded-full px-3.5 py-[9px] border ${
                    isSelected
                      ? 'bg-[#DDF6FB] border-[#087C94] border-[1.5px]'
                      : 'bg-background border-[#D8E2DF]'
                  }`}
                  onPress={() => toggleChange(chg)}
                  activeOpacity={0.8}
                >
                  <Ionicons
                    name={iconName}
                    size={14}
                    color={isSelected ? COLORS.primary : COLORS.textMuted}
                  />
                  <Text
                    className={`font-body-semibold text-xs ${
                      isSelected ? 'text-primary' : 'text-[#3D494D]'
                    }`}
                  >
                    {chg}
                  </Text>
                </TouchableOpacity>
              )
            })}
          </View>
        </View>

        {/* ── CTA Button ──────────────────────────────────────────────────── */}
        <TouchableOpacity
          className="flex-row items-center justify-center gap-2.5 bg-[#1D1D1D] rounded-full py-4 mt-2 shadow-md"
          style={{
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.22,
            shadowRadius: 8,
            elevation: 5,
          }}
          onPress={handleProceedToScan}
          activeOpacity={0.85}
        >
          <Ionicons name="scan" size={18} color={COLORS.textWhite} />
          <Text className="text-text-white font-heading text-lg">Analyse Symptoms + Scan</Text>
          <Ionicons name="arrow-forward" size={16} color={COLORS.textWhite} />
        </TouchableOpacity>

        <Text className="text-[#8A969A] font-body text-[11px] leading-4 text-center mt-3.5">
          Symptom details provide context for your private history log. This does not replace clinical consultation.
        </Text>
      </ScrollView>
    </View>
  )
}

export default ownerScreen(SymptomCheckerScreen)
