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
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 20,
          // CustomTabBar is absolutely positioned and does not reserve layout space.
          paddingBottom: Math.max(insets.bottom + 140, 160),
        }}
      >
        {/* Header */}
        <View className="py-3.5">
          <Text className="text-text-primary font-body-semibold text-2xl mb-1.5">Lesion Guide</Text>
          <Text className="text-text-secondary font-body text-sublabel leading-[19px]">
            Learn about different types of skin lesions and their characteristics for early detection.
          </Text>
        </View>

        {/* Medical Advisory Callout */}
        <View className="flex-row items-start gap-2.5 bg-surface-tint rounded-card-md border border-primary-light p-3 mb-4">
          <Ionicons name="information-circle-outline" size={20} color="#087C94" />
          <Text className="flex-1 text-primary font-body text-disclaimer leading-[17px]">
            This guide is for informational screening awareness only. It does not provide medical diagnoses. Always consult a dermatologist for clinical evaluation.
          </Text>
        </View>

        {/* Filter Tabs */}
        <View className="flex-row bg-surface rounded-card-md p-1 mb-4">
          {CATEGORY_TABS.map((tab) => {
            const isActive = activeTab === tab.key
            return (
              <TouchableOpacity
                key={tab.key}
                className={`flex-1 py-2 items-center rounded-card-sm ${isActive ? 'bg-white shadow-soft' : ''}`}
                style={isActive ? { elevation: 2 } : undefined}
                onPress={() => setActiveTab(tab.key)}
                activeOpacity={0.8}
              >
                <Text className={`font-body-semibold text-sublabel ${isActive ? 'text-text-primary' : 'text-text-muted'}`}>
                  {tab.label}
                </Text>
              </TouchableOpacity>
            )
          })}
        </View>

        {/* Lesion Grid Cards */}
        <View className="gap-3">
          {filteredItems.map((item) => {
            const isExpanded = expandedCode === item.code
            return (
              <TouchableOpacity
                key={item.code}
                className="rounded-card border border-border p-4"
                style={{ backgroundColor: item.cardBg }}
                onPress={() => toggleExpand(item.code)}
                activeOpacity={0.85}
              >
                <View className="flex-row justify-between items-center mb-2.5">
                  <View className="bg-text-primary rounded-lg px-2 py-[3px]">
                    <Text className="text-text-white font-body-semibold text-caption tracking-[0.5px]">{item.code}</Text>
                  </View>
                  <View className="rounded-[6px] px-2 py-[3px]" style={{ backgroundColor: item.badgeBg }}>
                    <Text className="font-body-semibold text-micro tracking-[0.4px]" style={{ color: item.badgeText }}>
                      {item.riskLabel}
                    </Text>
                  </View>
                </View>

                <Text className="text-text-primary font-body-semibold text-base mb-1">{item.name}</Text>
                <Text className="text-text-secondary font-body text-sublabel leading-[18px]">{item.description}</Text>

                {isExpanded ? (
                  <View className="mt-3 pt-2.5 border-t border-[#ECEFF0]">
                    <Text className="text-text-primary font-body-semibold text-disclaimer mb-1.5">Key Visual Signs:</Text>
                    {item.features.map((feat, idx) => (
                      <View key={idx} className="flex-row items-start gap-1.5 mb-1">
                        <Ionicons name="checkmark-circle" size={14} color="#087C94" />
                        <Text className="flex-1 text-text-secondary-alt font-body text-disclaimer leading-4">{feat}</Text>
                      </View>
                    ))}
                  </View>
                ) : (
                  <View className="flex-row items-center justify-between mt-2.5 pt-2 border-t border-[#ECEFF0]">
                    <Text className="text-text-muted font-body text-caption">Tap to learn more</Text>
                    <Ionicons name="chevron-down" size={14} color="#728085" />
                  </View>
                )}
              </TouchableOpacity>
            )
          })}
        </View>

        {/* ABCDE Screening Reference Card */}
        <View className="bg-[#F7FAF9] rounded-card-lg border border-border-subtle p-4.5 mt-5">
          <Text className="text-text-primary font-body-semibold text-base mb-1">The ABCDE Rule of Skin Screening</Text>
          <Text className="text-text-secondary font-body text-disclaimer leading-[17px] mb-3.5">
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
    <View className="flex-row items-start gap-3 mb-2.5">
      <View className="w-7 h-7 rounded-full bg-text-link items-center justify-center">
        <Text className="text-text-white font-body-semibold text-sublabel">{letter}</Text>
      </View>
      <View className="flex-1">
        <Text className="text-text-primary font-body-semibold text-sublabel">{title}</Text>
        <Text className="text-text-secondary font-body text-caption leading-[15px]">{desc}</Text>
      </View>
    </View>
  )
}
