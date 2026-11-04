/**
 * Symptom Checker Screen — matches Symptom Checker.pdf design.
 *
 * Provides structured pre-scan guidance and collects optional lesion context:
 *   • STEP 01: Body zone selection (Face/Neck, Arm, Torso, Back, Leg, Hand/Foot)
 *   • STEP 02: Duration noticed (<1 week, 1-4 weeks, 1+ months)
 *   • STEP 03: Recent symptom changes (Growing, Bleeding, Itching, Color change, None)
 *   • CTA: "Analyse Symptoms + Scan" — routes to the Scan screen
 */

import { symptomCheckerStyles as styles } from '@/styles/symptomChecker.styles'
import { Ionicons } from '@expo/vector-icons'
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

export default function SymptomCheckerScreen() {
  const insets = useSafeAreaInsets()
  const router = useRouter()

  const [selectedZone, setSelectedZone] = useState<string>('')
  const [bodyView, setBodyView] = useState<'front' | 'back'>('front')
  const [selectedDuration, setSelectedDuration] = useState<string>('')
  const [selectedChanges, setSelectedChanges] = useState<string[]>([])

  const toggleChange = (change: string) => {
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

  const handleProceedToScan = () => {
    const notesParts = [
      selectedDuration ? `Duration: ${selectedDuration}` : null,
      selectedChanges.length > 0 ? `Changes: ${selectedChanges.join(', ')}` : null,
    ].filter(Boolean)
    const notesString = notesParts.join(' | ')

    router.push({
      pathname: '/(tabs)/scan',
      params: {
        bodySite: selectedZone || '',
        symptomNotes: notesString || '',
      },
    })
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
        <Text style={styles.brandTitle}>Varna</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: Math.max(insets.bottom + 40, 60) },
        ]}
      >
        <Text style={styles.screenTitle}>Symptom Checker</Text>
        <Text style={styles.screenSubtitle}>
          Please provide details about the lesion to help us analyze it effectively before scanning.
        </Text>

        {/* STEP 01 */}
        <View style={styles.stepCard}>
          <Text style={styles.stepBadge}>STEP 01</Text>
          <Text style={styles.stepQuestion}>Where is the lesion?</Text>
          <Text style={styles.stepHelper}>Tap the interactive anatomical map or select a quick tag:</Text>

          {/* Interactive 2D Body Map */}
          <View style={styles.bodyMapWrapper}>
            <View style={styles.viewToggleRow}>
              <TouchableOpacity
                style={[styles.viewTogglePill, bodyView === 'front' && styles.viewTogglePillActive]}
                onPress={() => setBodyView('front')}
                activeOpacity={0.8}
              >
                <Text style={[styles.viewToggleText, bodyView === 'front' && styles.viewToggleTextActive]}>
                  Anterior (Front)
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.viewTogglePill, bodyView === 'back' && styles.viewTogglePillActive]}
                onPress={() => setBodyView('back')}
                activeOpacity={0.8}
              >
                <Text style={[styles.viewToggleText, bodyView === 'back' && styles.viewToggleTextActive]}>
                  Posterior (Back)
                </Text>
              </TouchableOpacity>
            </View>

            {/* Silhouette Figure */}
            <View style={styles.figureContainer}>
              {/* Head / Neck */}
              <TouchableOpacity
                style={[
                  styles.figureHead,
                  selectedZone === 'Face / Neck' && styles.figureRegionActive,
                ]}
                onPress={() => setSelectedZone('Face / Neck')}
                activeOpacity={0.7}
              >
                <Ionicons
                  name="happy-outline"
                  size={14}
                  color={selectedZone === 'Face / Neck' ? '#087C94' : '#526166'}
                />
                <Text style={[styles.figureLabel, selectedZone === 'Face / Neck' && styles.figureLabelActive]}>
                  Face / Neck
                </Text>
              </TouchableOpacity>

              {/* Upper Body (Chest/Torso or Upper Back + Arms) */}
              <View style={styles.figureTorsoRow}>
                <TouchableOpacity
                  style={[
                    styles.figureLimb,
                    selectedZone === 'Left Arm' && styles.figureRegionActive,
                  ]}
                  onPress={() => setSelectedZone('Left Arm')}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.figureLabel, selectedZone === 'Left Arm' && styles.figureLabelActive]}>
                    Left Arm
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.figureTorso,
                    (bodyView === 'front'
                      ? selectedZone === 'Torso / Chest'
                      : selectedZone === 'Upper Back') && styles.figureRegionActive,
                  ]}
                  onPress={() =>
                    setSelectedZone(bodyView === 'front' ? 'Torso / Chest' : 'Upper Back')
                  }
                  activeOpacity={0.7}
                >
                  <Text
                    style={[
                      styles.figureLabel,
                      (bodyView === 'front'
                        ? selectedZone === 'Torso / Chest'
                        : selectedZone === 'Upper Back') && styles.figureLabelActive,
                    ]}
                  >
                    {bodyView === 'front' ? 'Torso / Chest' : 'Upper Back'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.figureLimb,
                    selectedZone === 'Right Arm' && styles.figureRegionActive,
                  ]}
                  onPress={() => setSelectedZone('Right Arm')}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.figureLabel, selectedZone === 'Right Arm' && styles.figureLabelActive]}>
                    Right Arm
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Lower Torso / Lower Back */}
              {bodyView === 'back' && (
                <TouchableOpacity
                  style={[
                    styles.figureLowerBack,
                    selectedZone === 'Lower Back' && styles.figureRegionActive,
                  ]}
                  onPress={() => setSelectedZone('Lower Back')}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.figureLabel, selectedZone === 'Lower Back' && styles.figureLabelActive]}>
                    Lower Back
                  </Text>
                </TouchableOpacity>
              )}

              {/* Lower Body (Legs & Feet) */}
              <View style={styles.figureLegsRow}>
                <TouchableOpacity
                  style={[
                    styles.figureLeg,
                    selectedZone === 'Leg' && styles.figureRegionActive,
                  ]}
                  onPress={() => setSelectedZone('Leg')}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.figureLabel, selectedZone === 'Leg' && styles.figureLabelActive]}>
                    Legs
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.figureLeg,
                    selectedZone === 'Hand / Foot' && styles.figureRegionActive,
                  ]}
                  onPress={() => setSelectedZone('Hand / Foot')}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.figureLabel, selectedZone === 'Hand / Foot' && styles.figureLabelActive]}>
                    Hand / Foot
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {selectedZone ? (
              <View style={styles.selectedZoneBadge}>
                <Ionicons name="checkmark-circle" size={14} color="#087C94" />
                <Text style={styles.selectedZoneBadgeText}>Selected: {selectedZone}</Text>
              </View>
            ) : null}
          </View>

          <View style={styles.zoneGrid}>
            {BODY_ZONES.map((zone) => {
              const isSelected = selectedZone === zone
              return (
                <TouchableOpacity
                  key={zone}
                  style={[styles.chip, isSelected && styles.chipSelected]}
                  onPress={() => setSelectedZone(zone)}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[styles.chipText, isSelected && styles.chipTextSelected]}
                  >
                    {zone}
                  </Text>
                </TouchableOpacity>
              )
            })}
          </View>
        </View>

        {/* STEP 02 */}
        <View style={styles.stepCard}>
          <Text style={styles.stepBadge}>STEP 02</Text>
          <Text style={styles.stepQuestion}>How long have you noticed it?</Text>

          <View style={styles.rowChoices}>
            {DURATIONS.map((dur) => {
              const isSelected = selectedDuration === dur
              return (
                <TouchableOpacity
                  key={dur}
                  style={[styles.durationChip, isSelected && styles.durationChipSelected]}
                  onPress={() => setSelectedDuration(dur)}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.durationText,
                      isSelected && styles.durationTextSelected,
                    ]}
                  >
                    {dur}
                  </Text>
                </TouchableOpacity>
              )
            })}
          </View>
        </View>

        {/* STEP 03 */}
        <View style={styles.stepCard}>
          <Text style={styles.stepBadge}>STEP 03</Text>
          <Text style={styles.stepQuestion}>Any changes recently?</Text>

          <View style={styles.zoneGrid}>
            {SYMPTOM_CHANGES.map((chg) => {
              const isSelected = selectedChanges.includes(chg)
              return (
                <TouchableOpacity
                  key={chg}
                  style={[styles.chip, isSelected && styles.chipSelected]}
                  onPress={() => toggleChange(chg)}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[styles.chipText, isSelected && styles.chipTextSelected]}
                  >
                    {chg}
                  </Text>
                </TouchableOpacity>
              )
            })}
          </View>
        </View>

        {/* CTA Button */}
        <TouchableOpacity
          style={styles.ctaButton}
          onPress={handleProceedToScan}
          activeOpacity={0.85}
        >
          <Ionicons name="scan" size={18} color="#191C1D" />
          <Text style={styles.ctaButtonText}>Analyse Symptoms + Scan</Text>
        </TouchableOpacity>

        <Text style={styles.disclaimerText}>
          Symptom details provide context for your private history log. This does not replace clinical consultation.
        </Text>
      </ScrollView>
    </View>
  )
}


