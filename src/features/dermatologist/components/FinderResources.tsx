import { COLORS } from '@/src/theme/theme'
import { Ionicons } from '@expo/vector-icons'
import React from 'react'
import { Text, TouchableOpacity, View } from 'react-native'

const DIRECTORIES = [
  {
    name: 'American Academy of Dermatology',
    description: 'United States · Find a dermatologist',
    url: 'https://find-a-derm.aad.org/',
  },
  {
    name: 'Skin Cancer Foundation',
    description: 'Treatment resources · Find a doctor',
    url: 'https://www.skincancer.org/treatment-resources/find-a-doctor/',
  },
  {
    name: 'British Association of Dermatologists',
    description: 'United Kingdom · Patient resources',
    url: 'https://www.bad.org.uk/',
  },
]

const VISIT_NOTES = [
  'Note when the spot appeared and how it has changed.',
  'Write down symptoms such as itching or bleeding.',
  'Bring photos from your scan history to discuss with your doctor.',
]

export default function FinderResources({ onOpenDirectory }: { onOpenDirectory: (url: string) => void }) {
  return (
    <View className="mt-8">
      <Text accessibilityRole="header" className="font-body-semibold text-title-sm text-text-primary">
        Professional directories
      </Text>
      <Text className="mt-2 mb-4 font-body text-sublabel leading-5 text-text-secondary">
        More ways to find care and information.
      </Text>
      <View className="border-t border-border">
        {DIRECTORIES.map((directory) => (
          <TouchableOpacity
            key={directory.url}
            className="flex-row items-center gap-5 border-b border-border py-5"
            onPress={() => onOpenDirectory(directory.url)}
            activeOpacity={0.6}
            accessibilityRole="link"
            accessibilityLabel={directory.name}
            accessibilityHint="Opens the organisation's website in your browser."
          >
            <View className="flex-1">
              <Text className="font-body-semibold text-sm leading-[22px] text-text-primary">{directory.name}</Text>
              <Text className="mt-1 font-body text-xs leading-[18px] text-text-secondary">{directory.description}</Text>
            </View>
            <Ionicons name="open-outline" size={18} color={COLORS.textLink} />
          </TouchableOpacity>
        ))}
      </View>

      <View className="mt-8 rounded-card bg-surface p-5">
        <Text accessibilityRole="header" className="mb-4 font-body-semibold text-base text-text-primary">
          Before your appointment
        </Text>
        <View className="gap-4">
          {VISIT_NOTES.map((note, index) => (
            <View key={note} className="flex-row items-start gap-3">
              <Text className="font-body-semibold text-xs leading-[22px] text-text-link">0{index + 1}</Text>
              <Text className="flex-1 font-body text-sublabel leading-[22px] text-text-secondary-alt">{note}</Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  )
}
