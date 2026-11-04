/**
 * Lesion Guide / Learn Screen — matches Lesion Guide.pdf design.
 *
 * Implements:
 *   • Filter tabs: All · Malignant · Benign · Pre-C
 *   • Educational cards for the 8 classes recognized by ProjectVarnaNet
 *   • Risk & malignancy status badges
 *   • ABCDE clinical screening criteria reference
 *   • Clear medical disclaimer: educational only, not a medical diagnosis
 */

import { learnStyles as styles } from '@/styles/learn.styles'
import { Ionicons } from '@expo/vector-icons'
import React, { useState } from 'react'
import {
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

type GuideCategory = 'all' | 'malignant' | 'benign' | 'precancerous'

interface LesionInfo {
  code: string
  name: string
  category: 'malignant' | 'benign' | 'precancerous'
  riskLabel: 'HIGH RISK' | 'BENIGN' | 'PRE-CANCEROUS'
  badgeBg: string
  badgeText: string
  cardBg: string
  description: string
  features: string[]
}

const LESION_CATALOG: LesionInfo[] = [
  {
    code: 'MEL',
    name: 'Melanoma',
    category: 'malignant',
    riskLabel: 'HIGH RISK',
    badgeBg: '#FDECEC',
    badgeText: '#C62828',
    cardBg: '#FFF9F9',
    description:
      'A dangerous form of skin cancer that arises in pigment-producing melanocytes. Early identification is crucial for effective treatment.',
    features: [
      'Asymmetrical shape or irregular jagged borders',
      'Uneven color: shades of black, brown, red, or blue',
      'Often evolves in size, shape, or elevation over time',
    ],
  },
  {
    code: 'BCC',
    name: 'Basal Cell Carcinoma',
    category: 'malignant',
    riskLabel: 'HIGH RISK',
    badgeBg: '#FDECEC',
    badgeText: '#C62828',
    cardBg: '#FFF9F9',
    description:
      'The most common skin malignancy. Grows slowly and rarely spreads to distant sites, but can cause local tissue destruction if untreated.',
    features: [
      'Pearly, waxy, or translucent bump',
      'Visible tiny blood vessels (telangiectasia)',
      'May bleed easily or develop a central depression/crust',
    ],
  },
  {
    code: 'SCC',
    name: 'Squamous Cell Carcinoma',
    category: 'malignant',
    riskLabel: 'HIGH RISK',
    badgeBg: '#FDECEC',
    badgeText: '#C62828',
    cardBg: '#FFF9F9',
    description:
      'Second most common skin cancer, arising from squamous cells in the outer epidermis. Commonly located on sun-exposed areas.',
    features: [
      'Firm, red nodule or flat sore with a scaly crust',
      'May ulcerate or fail to heal over several weeks',
      'Often arises from preexisting actinic keratosis',
    ],
  },
  {
    code: 'AKIEC',
    name: 'Actinic Keratoses',
    category: 'precancerous',
    riskLabel: 'PRE-CANCEROUS',
    badgeBg: '#FFF3E0',
    badgeText: '#E65100',
    cardBg: '#FFFDF9',
    description:
      'A precancerous, rough or scaly patch caused by years of chronic sun exposure. A small percentage can progress to squamous cell carcinoma.',
    features: [
      'Dry, rough, or sandpapery patch on sun-exposed skin',
      'Color ranges from skin-toned to reddish-brown',
      'May itch, sting, or feel tender when touched',
    ],
  },
  {
    code: 'NV',
    name: 'Melanocytic Nevi',
    category: 'benign',
    riskLabel: 'BENIGN',
    badgeBg: '#E8F7EE',
    badgeText: '#168447',
    cardBg: '#F9FCFA',
    description:
      'Common benign mole resulting from localized proliferation of melanocytes. The vast majority are harmless.',
    features: [
      'Symmetric round or oval shape with smooth borders',
      'Uniform color, typically tan, brown, or flesh-toned',
      'Remains stable in appearance over long periods',
    ],
  },
  {
    code: 'BKL',
    name: 'Benign Keratosis',
    category: 'benign',
    riskLabel: 'BENIGN',
    badgeBg: '#E8F7EE',
    badgeText: '#168447',
    cardBg: '#F9FCFA',
    description:
      'A very common, non-cancerous skin growth that increases with age. Often referred to as seborrheic keratosis or solar lentigo.',
    features: [
      'Pasted-on or "stuck-on" appearance',
      'Waxy, scaly, or slightly elevated surface',
      'Varies from light tan to dark brown/black',
    ],
  },
  {
    code: 'DF',
    name: 'Dermatofibroma',
    category: 'benign',
    riskLabel: 'BENIGN',
    badgeBg: '#E8F7EE',
    badgeText: '#168447',
    cardBg: '#F9FCFA',
    description:
      'A harmless, firm, fibrous nodule commonly found on the lower legs. Caused by an overgrowth of fibrous tissue in the dermis.',
    features: [
      'Small, firm button-like bump beneath the skin surface',
      'Dimples inward when pinched between two fingers ("fitzpatrick sign")',
      'Pink, red, brown, or yellowish-brown hue',
    ],
  },
  {
    code: 'VASC',
    name: 'Vascular Lesion',
    category: 'benign',
    riskLabel: 'BENIGN',
    badgeBg: '#E8F7EE',
    badgeText: '#168447',
    cardBg: '#F9FCFA',
    description:
      'Benign vascular malformations or proliferations of blood vessels, such as cherry angiomas or angiokeratomas.',
    features: [
      'Distinct bright red, purple, or bluish coloration',
      'Typically small, smooth, flat or slightly domed',
      'May blanch briefly when direct pressure is applied',
    ],
  },
]

const CATEGORY_TABS: { key: GuideCategory; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'malignant', label: 'Malignant' },
  { key: 'benign', label: 'Benign' },
  { key: 'precancerous', label: 'Pre-C' },
]

export default function LearnScreen() {
  const insets = useSafeAreaInsets()
  const [activeTab, setActiveTab] = useState<GuideCategory>('all')
  const [expandedCode, setExpandedCode] = useState<string | null>(null)

  const filteredItems = LESION_CATALOG.filter((item) => {
    if (activeTab === 'all') return true
    return item.category === activeTab
  })

  const toggleExpand = (code: string) => {
    setExpandedCode((prev) => (prev === code ? null : code))
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: Math.max(insets.bottom + 100, 120) },
        ]}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Lesion Guide</Text>
          <Text style={styles.headerSubtitle}>
            Learn about different types of skin lesions and their characteristics for early detection.
          </Text>
        </View>

        {/* Medical Advisory Callout */}
        <View style={styles.advisoryCard}>
          <Ionicons name="information-circle-outline" size={20} color="#087C94" />
          <Text style={styles.advisoryText}>
            This guide is for informational screening awareness only. It does not provide medical diagnoses. Always consult a dermatologist for clinical evaluation.
          </Text>
        </View>

        {/* Filter Tabs */}
        <View style={styles.tabsRow}>
          {CATEGORY_TABS.map((tab) => {
            const isActive = activeTab === tab.key
            return (
              <TouchableOpacity
                key={tab.key}
                style={[styles.tabButton, isActive && styles.tabButtonActive]}
                onPress={() => setActiveTab(tab.key)}
                activeOpacity={0.8}
              >
                <Text style={[styles.tabText, isActive && styles.tabTextActive]}>
                  {tab.label}
                </Text>
              </TouchableOpacity>
            )
          })}
        </View>

        {/* Lesion Grid Cards */}
        <View style={styles.grid}>
          {filteredItems.map((item) => {
            const isExpanded = expandedCode === item.code
            return (
              <TouchableOpacity
                key={item.code}
                style={[styles.card, { backgroundColor: item.cardBg }]}
                onPress={() => toggleExpand(item.code)}
                activeOpacity={0.85}
              >
                <View style={styles.cardHeader}>
                  <View style={styles.codeBadge}>
                    <Text style={styles.codeText}>{item.code}</Text>
                  </View>
                  <View style={[styles.riskBadge, { backgroundColor: item.badgeBg }]}>
                    <Text style={[styles.riskBadgeText, { color: item.badgeText }]}>
                      {item.riskLabel}
                    </Text>
                  </View>
                </View>

                <Text style={styles.cardTitle}>{item.name}</Text>
                <Text style={styles.cardDescription}>{item.description}</Text>

                {isExpanded ? (
                  <View style={styles.featuresSection}>
                    <Text style={styles.featuresHeading}>Key Visual Signs:</Text>
                    {item.features.map((feat, idx) => (
                      <View key={idx} style={styles.featureRow}>
                        <Ionicons name="checkmark-circle" size={14} color="#087C94" />
                        <Text style={styles.featureText}>{feat}</Text>
                      </View>
                    ))}
                  </View>
                ) : (
                  <View style={styles.expandRow}>
                    <Text style={styles.expandText}>Tap to learn more</Text>
                    <Ionicons name="chevron-down" size={14} color="#728085" />
                  </View>
                )}
              </TouchableOpacity>
            )
          })}
        </View>

        {/* ABCDE Screening Reference Card */}
        <View style={styles.abcdeSection}>
          <Text style={styles.abcdeTitle}>The ABCDE Rule of Skin Screening</Text>
          <Text style={styles.abcdeIntro}>
            Dermatologists recommend checking your moles regularly using the ABCDE guidelines:
          </Text>

          <AbcdeRow
            letter="A"
            title="Asymmetry"
            desc="One half of the spot does not match the other half."
          />
          <AbcdeRow
            letter="B"
            title="Border"
            desc="Edges are irregular, scalloped, poorly defined, or notched."
          />
          <AbcdeRow
            letter="C"
            title="Color"
            desc="Varying colors within the same lesion (tan, brown, black, red, or white)."
          />
          <AbcdeRow
            letter="D"
            title="Diameter"
            desc="Usually greater than 6mm (pencil eraser size), though can be smaller."
          />
          <AbcdeRow
            letter="E"
            title="Evolving"
            desc="The mole is changing in size, shape, color, or symptoms (itching/bleeding)."
          />
        </View>
      </ScrollView>
    </View>
  )
}

function AbcdeRow({
  letter,
  title,
  desc,
}: {
  letter: string
  title: string
  desc: string
}) {
  return (
    <View style={styles.abcdeRow}>
      <View style={styles.letterBadge}>
        <Text style={styles.letterText}>{letter}</Text>
      </View>
      <View style={styles.abcdeCopy}>
        <Text style={styles.abcdeRowTitle}>{title}</Text>
        <Text style={styles.abcdeRowDesc}>{desc}</Text>
      </View>
    </View>
  )
}

