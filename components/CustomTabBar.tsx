import React from 'react'
import { Pressable, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import * as Haptics from 'expo-haptics'

/* ─── Design-token colour constants ───────────────────────────────
 * Ionicons `color` prop requires a string — it can't consume a
 * NativeWind className.  These mirror the Tailwind tokens defined
 * in tailwind.config.js → colors → tab-active / tab-inactive.    */
const TOKEN = {
  active: '#49cbeb',                    // → tab-active
  inactive: 'rgba(255, 255, 255, 0.6)', // → tab-inactive
} as const

/* ─── Icon mapping ────────────────────────────────────────────────
 * The ONLY app-specific piece in this component.
 * Swap this record to reuse the pill shell for a different tab set.
 * Keys must match the Tabs.Screen `name` values in _layout.tsx.   */
type IoniconsName = React.ComponentProps<typeof Ionicons>['name']

interface IconPair {
  active: IoniconsName
  inactive: IoniconsName
}

const TAB_ICONS: Record<string, IconPair> = {
  index:   { active: 'home',          inactive: 'home-outline'          },
  scan:    { active: 'scan',          inactive: 'scan-outline'          },
  history: { active: 'time',          inactive: 'time-outline'          },
  learn:   { active: 'book',          inactive: 'book-outline'          },
  profile: { active: 'person-circle', inactive: 'person-circle-outline' },
}

const FALLBACK_ICON: IconPair = {
  active: 'ellipsis-horizontal',
  inactive: 'ellipsis-horizontal-outline',
}

/* Icon size from DESIGN.md — ~20 px for tab artwork */
const ICON_SIZE = 20

/* ─── Component ──────────────────────────────────────────────────*/
export default function CustomTabBar({
  state,
  descriptors,
  navigation,
}: BottomTabBarProps) {
  const insets = useSafeAreaInsets()

  return (
    <View
      className='absolute left-md right-md rounded-full bg-tab-bar flex-row items-center justify-evenly py-2.5 px-sm shadow-deep'
      style={{
        /* Dynamic safe-area offset — at least lg (24 px) from screen
           bottom, pushed higher on notch devices.                   */
        bottom: Math.max(insets.bottom + 8, 24),
      }}
    >
      {state.routes.map((route, index) => {
        const { options } = descriptors[route.key]
        const isFocused = state.index === index

        // ── icon ──
        const pair = TAB_ICONS[route.name] ?? FALLBACK_ICON
        const iconName = isFocused ? pair.active : pair.inactive
        const iconColor = isFocused ? TOKEN.active : TOKEN.inactive

        // ── label ──
        const label =
          typeof options.tabBarLabel === 'string'
            ? options.tabBarLabel
            : options.title ?? route.name

        // ── handlers ──
        const onPress = () => {
          Haptics.selectionAsync()
          const event = navigation.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          })
          if (!isFocused && !event.defaultPrevented) {
            navigation.navigate(route.name, route.params)
          }
        }

        const onLongPress = () => {
          navigation.emit({ type: 'tabLongPress', target: route.key })
        }

        return (
          <Pressable
            key={route.key}
            accessibilityRole='button'
            accessibilityState={isFocused ? { selected: true } : {}}
            accessibilityLabel={options.tabBarAccessibilityLabel}
            testID={`tab-${route.name}`}
            onPress={onPress}
            onLongPress={onLongPress}
            className='items-center justify-center flex-1 active:opacity-70'
          >
            <Ionicons name={iconName} size={ICON_SIZE} color={iconColor} />

            <Text
              className={`font-body-semibold text-tab mt-xs ${
                isFocused ? 'text-tab-active' : 'text-tab-inactive'
              }`}
              numberOfLines={1}
            >
              {label}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}
