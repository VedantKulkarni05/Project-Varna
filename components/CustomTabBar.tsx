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
 * Tab bar color tokens matching Figma design.
 */
const TOKEN = {
  active: '#49CBEB',
  inactive: 'rgba(255, 255, 255, 0.55)'
} as const

/**
 * Defines the active and inactive Ionicons used by each tab.
 * Perfectly mapped to the Figma design in Design-set1.png:
 * - Home: House icon
 * - Scan: Viewfinder / scanner reticle
 * - History: Clock / timer icon
 * - Learn: Open book icon
 * - Profile: Person silhouette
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
    active: 'person',
    inactive: 'person-outline'
  }
}

const FALLBACK_ICON: IconPair = {
  active: 'ellipsis-horizontal',
  inactive: 'ellipsis-horizontal-outline'
}

const ICON_SIZE = 22

type TabItemProps = {
  index: number
  route: any
  isFocused: boolean
  options: any
  navigation: BottomTabBarProps['navigation']
}

function TabItem ({
  index: _index,
  route,
  isFocused,
  options,
  navigation
}: TabItemProps) {
  const pair = TAB_ICONS[route.name] ?? FALLBACK_ICON
  const iconName = isFocused ? pair.active : pair.inactive
  const iconColor = isFocused ? TOKEN.active : TOKEN.inactive

  const scale = useRef(new Animated.Value(isFocused ? 1.05 : 1)).current

  useEffect(() => {
    Animated.spring(scale, {
      toValue: isFocused ? 1.05 : 1,
      useNativeDriver: true,
      speed: 16,
      bounciness: 4
    }).start()
  }, [isFocused, scale])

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

  const onLongPress = useCallback(() => {
    navigation.emit({
      type: 'tabLongPress',
      target: route.key
    })
  }, [navigation, route.key])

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
      hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
      style={styles.pressable}
    >
      <Animated.View
        style={{
          transform: [{ scale }],
          alignItems: 'center',
          justifyContent: 'center'
        }}
      >
        <Ionicons name={iconName} size={ICON_SIZE} color={iconColor} />

        <Text
          style={{
            marginTop: 4,
            fontSize: 10,
            fontFamily: 'PlusJakartaSans_600SemiBold',
            color: iconColor,
            letterSpacing: 0.2
          }}
          numberOfLines={1}
        >
          {label}
        </Text>
      </Animated.View>
    </Pressable>
  )
}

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
      className='absolute left-6 right-6 flex-row items-center justify-around rounded-full bg-[#1B1B1B] px-3 py-3'
      style={[
        styles.container,
        { bottom: Math.max(insets.bottom + 16, 28) }
      ]}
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
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.4,
      shadowRadius: 20
    },
    default: {
      elevation: 16
    }
  }),
  pressable: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 2
  }
})
