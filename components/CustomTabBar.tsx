import { Ionicons } from '@expo/vector-icons'
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs'
import * as Haptics from 'expo-haptics'
import React, { useCallback, useEffect, useMemo, useRef } from 'react'
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

/**
 * Tab bar color tokens.
 * Native icon colors require raw color values rather than NativeWind classes.
 */
const TOKEN = {
  active: '#49cbeb',
  inactive: 'rgba(255, 255, 255, 0.6)'
} as const

/**
 * Defines the active and inactive Ionicons used by each tab.
 * Keys must match the corresponding Tabs.Screen names.
 */
type IoniconsName = React.ComponentProps<typeof Ionicons>['name']

interface IconPair {
  active: IoniconsName
  inactive: IoniconsName
}

const TAB_ICONS: Record<string, IconPair> = {
  index: {
    active: 'home',
    inactive: 'home-outline'
  },
  scan: {
    active: 'scan',
    inactive: 'scan-outline'
  },
  history: {
    active: 'time',
    inactive: 'time-outline'
  },
  learn: {
    active: 'book',
    inactive: 'book-outline'
  },
  profile: {
    active: 'person-circle',
    inactive: 'person-circle-outline'
  }
}

/**
 * Used when a route does not have an explicit icon configuration.
 */
const FALLBACK_ICON: IconPair = {
  active: 'ellipsis-horizontal',
  inactive: 'ellipsis-horizontal-outline'
}

/**
 * Standard tab icon size defined by the application design system.
 */
const ICON_SIZE = 20

type TabItemProps = {
  index: number
  route: any
  isFocused: boolean
  options: any
  navigation: BottomTabBarProps['navigation']
}

function TabItem ({
  index,
  route,
  isFocused,
  options,
  navigation
}: TabItemProps) {
  const pair = TAB_ICONS[route.name] ?? FALLBACK_ICON
  const iconName = isFocused ? pair.active : pair.inactive
  const iconColor = isFocused ? TOKEN.active : TOKEN.inactive

  /**
   * Keeps the animated value stable across renders.
   */
  const scale = useRef(new Animated.Value(isFocused ? 1.05 : 1)).current

  /**
   * Subtly emphasizes the active tab when selection changes.
   */
  useEffect(() => {
    Animated.spring(scale, {
      toValue: isFocused ? 1.05 : 1,
      useNativeDriver: true,
      speed: 12,
      bounciness: 8
    }).start()
  }, [isFocused, scale])

  /**
   * Handles tab selection, haptic feedback, and navigation events.
   */
  const onPress = useCallback(() => {
    void Haptics.selectionAsync()

    const event = navigation.emit({
      type: 'tabPress',
      target: route.key,
      canPreventDefault: true
    })

    if (!isFocused && !event.defaultPrevented) {
      navigation.navigate(route.name, route.params)
    }
  }, [isFocused, navigation, route.key, route.name, route.params])

  /**
   * Preserves React Navigation's standard long-press behavior.
   */
  const onLongPress = useCallback(() => {
    navigation.emit({
      type: 'tabLongPress',
      target: route.key
    })
  }, [navigation, route.key])

  /**
   * Resolves the visible label from the configured tab label or title.
   */
  const label = useMemo(() => {
    return typeof options.tabBarLabel === 'string'
      ? options.tabBarLabel
      : options.title ?? route.name
  }, [options, route.name])

  return (
    <Pressable
      accessibilityRole='button'
      accessibilityState={isFocused ? { selected: true } : {}}
      accessibilityLabel={options.tabBarAccessibilityLabel}
      testID={`tab-${route.name}`}
      onPress={onPress}
      onLongPress={onLongPress}
      hitSlop={{ top: 8, bottom: 8, left: 12, right: 12 }}
      style={styles.pressable}
    >
      <Animated.View
        style={{
          transform: [{ scale }],
          alignItems: 'center'
        }}
      >
        <Ionicons name={iconName} size={ICON_SIZE} color={iconColor} />

        <Text
          className={`mt-xs font-body-semibold text-tab ${
            isFocused ? 'text-tab-active' : 'text-tab-inactive'
          }`}
          numberOfLines={1}
        >
          {label}
        </Text>
      </Animated.View>
    </Pressable>
  )
}

/**
 * Prevents unnecessary tab item renders when route focus has not changed.
 */
const MemoTabItem = React.memo(TabItem, (prev, next) => {
  return prev.isFocused === next.isFocused && prev.route.key === next.route.key
})

export default function CustomTabBar ({
  state,
  descriptors,
  navigation
}: BottomTabBarProps) {
  const insets = useSafeAreaInsets()

  return (
    <View
      className='absolute left-md right-md flex-row items-center justify-evenly rounded-full bg-tab-bar px-sm py-2.5 shadow-deep'
      style={{
        ...styles.container,
        bottom: Math.max(insets.bottom + 8, 24)
      }}
    >
      {state.routes.map((route, index) => {
        const { options } = descriptors[route.key]
        const isFocused = state.index === index

        return (
          <MemoTabItem
            key={route.key}
            index={index}
            route={route}
            isFocused={isFocused}
            options={options}
            navigation={navigation}
          />
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  container: Platform.select({
    ios: {
      // iOS uses shadow properties instead of elevation.
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.12,
      shadowRadius: 12
    },
    default: {
      elevation: 8
    }
  }),
  pressable: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center'
  }
})
