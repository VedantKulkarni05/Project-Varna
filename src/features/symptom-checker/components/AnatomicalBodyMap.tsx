/**
 * AnatomicalBodyMap — Interactive SVG anatomical silhouette for body zone selection.
 *
 * Features:
 *   • Anterior (Front) and Posterior (Back) toggle with smooth Reanimated transition
 *   • Individual tappable SVG body zones with cyan (#49CBEB) glow on selection
 *   • Animated pulsating hotspot beacon marker at the selected zone centroid
 *   • Full bidirectional sync with the quick-chip strip below the map
 *   • Haptic feedback on zone selection
 *
 * Zone → BODY_ZONES data contract (unchanged):
 *   'Face / Neck' | 'Left Arm' | 'Right Arm' | 'Torso / Chest' |
 *   'Upper Back'  | 'Lower Back' | 'Leg' | 'Hand / Foot' | 'Other'
 */

import React, { useEffect, useMemo } from 'react'
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  Easing,
} from 'react-native-reanimated'
import Svg, { Ellipse, Path, Rect, G } from 'react-native-svg'
import * as Haptics from 'expo-haptics'

// ─── Types ───────────────────────────────────────────────────────────────────

export type BodyZone =
  | 'Face / Neck'
  | 'Left Arm'
  | 'Right Arm'
  | 'Torso / Chest'
  | 'Upper Back'
  | 'Lower Back'
  | 'Leg'
  | 'Hand / Foot'
  | 'Other'

export interface AnatomicalBodyMapProps {
  selectedZone: string
  onSelectZone: (zone: BodyZone | string) => void
}

// ─── Color Tokens ─────────────────────────────────────────────────────────────

const C = {
  idle: '#EEF4F6',
  idleBorder: '#C8D8DC',
  active: '#C6EEF6',
  activeBorder: '#087C94',
  activeGlow: '#49CBEB',
  skin: '#E8F3F5',
  outline: '#B0C8CE',
  beacon: '#49CBEB',
  text: '#526166',
  textActive: '#087C94',
} as const

// ─── SVG ViewBox Constants ────────────────────────────────────────────────────
// All paths are designed for a 100 × 230 viewBox (portrait body silhouette)

const VB_W = 100
const VB_H = 230

// ─── Zone Centroids (for beacon pin placement, in viewBox coordinates) ────────

const FRONT_CENTROIDS: Record<string, { x: number; y: number }> = {
  'Face / Neck': { x: 50, y: 20 },
  'Left Arm': { x: 20, y: 95 },
  'Right Arm': { x: 80, y: 95 },
  'Torso / Chest': { x: 50, y: 85 },
  Leg: { x: 50, y: 175 },
  'Hand / Foot': { x: 50, y: 215 },
}

const BACK_CENTROIDS: Record<string, { x: number; y: number }> = {
  'Face / Neck': { x: 50, y: 20 },
  'Left Arm': { x: 20, y: 95 },
  'Right Arm': { x: 80, y: 95 },
  'Upper Back': { x: 50, y: 75 },
  'Lower Back': { x: 50, y: 110 },
  Leg: { x: 50, y: 175 },
  'Hand / Foot': { x: 50, y: 215 },
}

// ─── Anterior (Front) SVG ────────────────────────────────────────────────────

function FrontSilhouette({
  selected,
  onPress,
}: {
  selected: string
  onPress: (zone: BodyZone) => void
}) {
  const zone = (name: BodyZone) => ({
    fill: selected === name ? C.active : C.idle,
    stroke: selected === name ? C.activeBorder : C.idleBorder,
    strokeWidth: selected === name ? 1.8 : 1,
  })

  return (
    <Svg width="100%" height="100%" viewBox={`0 0 ${VB_W} ${VB_H}`}>
      {/* ── Head + Neck ── */}
      <G onPress={() => onPress('Face / Neck')}>
        {/* Head oval */}
        <Ellipse cx="50" cy="13" rx="13" ry="13" {...zone('Face / Neck')} />
        {/* Neck */}
        <Rect x="44" y="24" width="12" height="10" {...zone('Face / Neck')} rx="3" />
      </G>

      {/* ── Shoulders connecting to torso ── */}
      {/* Left Shoulder to Left Arm */}
      <G onPress={() => onPress('Left Arm')}>
        {/* Upper arm */}
        <Path
          d="M18 50 Q8 55 10 90 Q12 108 20 112 Q24 95 26 70 Q27 55 22 46 Z"
          {...zone('Left Arm')}
        />
        {/* Lower arm */}
        <Path
          d="M14 108 Q10 125 12 140 Q14 150 20 152 Q26 145 24 128 Q22 112 20 112 Z"
          {...zone('Left Arm')}
        />
      </G>

      {/* Right Arm */}
      <G onPress={() => onPress('Right Arm')}>
        <Path
          d="M82 50 Q92 55 90 90 Q88 108 80 112 Q76 95 74 70 Q73 55 78 46 Z"
          {...zone('Right Arm')}
        />
        <Path
          d="M86 108 Q90 125 88 140 Q86 150 80 152 Q74 145 76 128 Q78 112 80 112 Z"
          {...zone('Right Arm')}
        />
      </G>

      {/* ── Torso / Chest ── */}
      <G onPress={() => onPress('Torso / Chest')}>
        <Path
          d="M24 46 Q22 48 22 56 L22 118 Q22 125 28 128 L50 130 L72 128 Q78 125 78 118 L78 56 Q78 48 76 46 Q66 36 50 35 Q34 36 24 46 Z"
          {...zone('Torso / Chest')}
        />
      </G>

      {/* ── Legs ── */}
      <G onPress={() => onPress('Leg')}>
        {/* Left thigh */}
        <Path
          d="M28 130 Q24 135 23 155 Q22 170 24 185 Q26 195 32 196 Q38 196 40 185 Q42 170 42 155 Q42 140 40 130 Z"
          {...zone('Leg')}
        />
        {/* Right thigh */}
        <Path
          d="M72 130 Q76 135 77 155 Q78 170 76 185 Q74 195 68 196 Q62 196 60 185 Q58 170 58 155 Q58 140 60 130 Z"
          {...zone('Leg')}
        />
        {/* Left shin */}
        <Path
          d="M24 185 Q22 198 23 210 Q24 218 30 220 Q36 220 38 212 Q40 202 40 185 Z"
          {...zone('Leg')}
        />
        {/* Right shin */}
        <Path
          d="M76 185 Q78 198 77 210 Q76 218 70 220 Q64 220 62 212 Q60 202 60 185 Z"
          {...zone('Leg')}
        />
      </G>

      {/* ── Hands / Feet ── */}
      <G onPress={() => onPress('Hand / Foot')}>
        {/* Left hand */}
        <Ellipse cx="16" cy="150" rx="7" ry="5" {...zone('Hand / Foot')} />
        {/* Right hand */}
        <Ellipse cx="84" cy="150" rx="7" ry="5" {...zone('Hand / Foot')} />
        {/* Left foot */}
        <Ellipse cx="30" cy="222" rx="10" ry="5" {...zone('Hand / Foot')} />
        {/* Right foot */}
        <Ellipse cx="70" cy="222" rx="10" ry="5" {...zone('Hand / Foot')} />
      </G>
    </Svg>
  )
}

// ─── Posterior (Back) SVG ─────────────────────────────────────────────────────

function BackSilhouette({
  selected,
  onPress,
}: {
  selected: string
  onPress: (zone: BodyZone) => void
}) {
  const zone = (name: BodyZone) => ({
    fill: selected === name ? C.active : C.idle,
    stroke: selected === name ? C.activeBorder : C.idleBorder,
    strokeWidth: selected === name ? 1.8 : 1,
  })

  return (
    <Svg width="100%" height="100%" viewBox={`0 0 ${VB_W} ${VB_H}`}>
      {/* ── Head + Neck ── */}
      <G onPress={() => onPress('Face / Neck')}>
        <Ellipse cx="50" cy="13" rx="13" ry="13" {...zone('Face / Neck')} />
        <Rect x="44" y="24" width="12" height="10" {...zone('Face / Neck')} rx="3" />
      </G>

      {/* ── Left Arm (posterior) ── */}
      <G onPress={() => onPress('Left Arm')}>
        <Path
          d="M18 50 Q8 55 10 90 Q12 108 20 112 Q24 95 26 70 Q27 55 22 46 Z"
          {...zone('Left Arm')}
        />
        <Path
          d="M14 108 Q10 125 12 140 Q14 150 20 152 Q26 145 24 128 Q22 112 20 112 Z"
          {...zone('Left Arm')}
        />
      </G>

      {/* ── Right Arm (posterior) ── */}
      <G onPress={() => onPress('Right Arm')}>
        <Path
          d="M82 50 Q92 55 90 90 Q88 108 80 112 Q76 95 74 70 Q73 55 78 46 Z"
          {...zone('Right Arm')}
        />
        <Path
          d="M86 108 Q90 125 88 140 Q86 150 80 152 Q74 145 76 128 Q78 112 80 112 Z"
          {...zone('Right Arm')}
        />
      </G>

      {/* ── Upper Back ── */}
      <G onPress={() => onPress('Upper Back')}>
        <Path
          d="M24 46 Q22 48 22 56 L22 95 L78 95 L78 56 Q78 48 76 46 Q66 36 50 35 Q34 36 24 46 Z"
          {...zone('Upper Back')}
        />
      </G>

      {/* ── Lower Back ── */}
      <G onPress={() => onPress('Lower Back')}>
        <Path
          d="M22 95 L22 128 Q22 134 28 136 L50 138 L72 136 Q78 134 78 128 L78 95 Z"
          {...zone('Lower Back')}
        />
      </G>

      {/* ── Glutes + Legs ── */}
      <G onPress={() => onPress('Leg')}>
        {/* Glutes / upper leg transition */}
        <Path
          d="M28 136 Q24 140 23 155 Q22 170 24 185 Q26 195 32 196 Q38 196 40 185 Q42 170 42 155 Q42 140 40 136 Z"
          {...zone('Leg')}
        />
        <Path
          d="M72 136 Q76 140 77 155 Q78 170 76 185 Q74 195 68 196 Q62 196 60 185 Q58 170 58 155 Q58 140 60 136 Z"
          {...zone('Leg')}
        />
        {/* Calves */}
        <Path
          d="M24 185 Q22 198 23 210 Q24 218 30 220 Q36 220 38 212 Q40 202 40 185 Z"
          {...zone('Leg')}
        />
        <Path
          d="M76 185 Q78 198 77 210 Q76 218 70 220 Q64 220 62 212 Q60 202 60 185 Z"
          {...zone('Leg')}
        />
      </G>

      {/* ── Hands / Feet ── */}
      <G onPress={() => onPress('Hand / Foot')}>
        <Ellipse cx="16" cy="150" rx="7" ry="5" {...zone('Hand / Foot')} />
        <Ellipse cx="84" cy="150" rx="7" ry="5" {...zone('Hand / Foot')} />
        <Ellipse cx="30" cy="222" rx="10" ry="5" {...zone('Hand / Foot')} />
        <Ellipse cx="70" cy="222" rx="10" ry="5" {...zone('Hand / Foot')} />
      </G>
    </Svg>
  )
}

// ─── Hotspot Beacon ───────────────────────────────────────────────────────────

function HotspotBeacon({
  x,
  y,
  svgWidth,
  svgHeight,
}: {
  x: number
  y: number
  svgWidth: number
  svgHeight: number
}) {
  // Convert viewBox coords to component pixel coords
  const px = (x / VB_W) * svgWidth
  const py = (y / VB_H) * svgHeight

  const scale = useSharedValue(0.6)
  const opacity = useSharedValue(0)
  const ring1Opacity = useSharedValue(0)
  const ring1Scale = useSharedValue(1)
  const ring2Opacity = useSharedValue(0)
  const ring2Scale = useSharedValue(1)

  useEffect(() => {
    // Entrance
    scale.value = withSpring(1, { damping: 10, stiffness: 180 })
    opacity.value = withTiming(1, { duration: 220 })

    // Pulsing ring 1
    ring1Opacity.value = withRepeat(
      withSequence(
        withTiming(0.7, { duration: 400 }),
        withTiming(0, { duration: 700, easing: Easing.out(Easing.quad) }),
      ),
      -1,
      false,
    )
    ring1Scale.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 0 }),
        withTiming(2.6, { duration: 1100, easing: Easing.out(Easing.quad) }),
      ),
      -1,
      false,
    )

    // Pulsing ring 2 (offset)
    ring2Opacity.value = withRepeat(
      withSequence(
        withTiming(0, { duration: 400 }),
        withTiming(0.4, { duration: 100 }),
        withTiming(0, { duration: 600, easing: Easing.out(Easing.quad) }),
      ),
      -1,
      false,
    )
    ring2Scale.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 400 }),
        withTiming(2.2, { duration: 700, easing: Easing.out(Easing.quad) }),
      ),
      -1,
      false,
    )
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [x, y])

  const coreStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }))

  const ring1Style = useAnimatedStyle(() => ({
    opacity: ring1Opacity.value,
    transform: [{ scale: ring1Scale.value }],
  }))

  const ring2Style = useAnimatedStyle(() => ({
    opacity: ring2Opacity.value,
    transform: [{ scale: ring2Scale.value }],
  }))

  const DOT = 7

  return (
    <View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFillObject,
        { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
      ]}
    >
      {/* Ring 1 */}
      <Animated.View
        style={[
          {
            position: 'absolute',
            width: DOT * 2,
            height: DOT * 2,
            borderRadius: DOT,
            borderWidth: 1.5,
            borderColor: C.beacon,
            top: py - DOT,
            left: px - DOT,
          },
          ring1Style,
        ]}
      />
      {/* Ring 2 */}
      <Animated.View
        style={[
          {
            position: 'absolute',
            width: DOT * 2,
            height: DOT * 2,
            borderRadius: DOT,
            borderWidth: 1,
            borderColor: C.beacon,
            top: py - DOT,
            left: px - DOT,
          },
          ring2Style,
        ]}
      />
      {/* Core dot */}
      <Animated.View
        style={[
          {
            position: 'absolute',
            width: DOT,
            height: DOT,
            borderRadius: DOT / 2,
            backgroundColor: C.beacon,
            top: py - DOT / 2,
            left: px - DOT / 2,
            shadowColor: C.beacon,
            shadowOffset: { width: 0, height: 0 },
            shadowOpacity: 0.9,
            shadowRadius: 5,
            elevation: 4,
          },
          coreStyle,
        ]}
      />
    </View>
  )
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function AnatomicalBodyMap({
  selectedZone,
  onSelectZone,
}: AnatomicalBodyMapProps) {
  const [bodyView, setBodyView] = React.useState<'front' | 'back'>('front')
  const [containerSize, setContainerSize] = React.useState({ width: 0, height: 0 })

  // Fade animation between front/back views
  const viewOpacity = useSharedValue(1)

  const handleViewSwitch = (view: 'front' | 'back') => {
    if (view === bodyView) return
    void Haptics.selectionAsync()
    viewOpacity.value = withSequence(
      withTiming(0, { duration: 120 }),
      withTiming(1, { duration: 180 }),
    )
    setBodyView(view)
  }

  const svgAnimStyle = useAnimatedStyle(() => ({
    opacity: viewOpacity.value,
  }))

  const handleZonePress = (zone: BodyZone) => {
    void Haptics.selectionAsync()
    onSelectZone(zone)
  }

  // Compute hotspot position in pixel space
  const centroid = useMemo(() => {
    const map = bodyView === 'front' ? FRONT_CENTROIDS : BACK_CENTROIDS
    return map[selectedZone] ?? null
  }, [selectedZone, bodyView])

  return (
    <View className="items-center gap-2.5 pb-1">
      {/* ── View Toggle ── */}
      <View className="flex-row bg-[#EEF4F6] rounded-full p-[3px] gap-0.5 self-center">
        <TouchableOpacity
          className={`px-4 py-1.5 rounded-[18px] ${
            bodyView === 'front' ? 'bg-primary shadow-sm shadow-primary' : ''
          }`}
          style={bodyView === 'front' ? { elevation: 2 } : undefined}
          onPress={() => handleViewSwitch('front')}
          activeOpacity={0.8}
        >
          <Text
            className={`font-body-semibold text-[11px] ${
              bodyView === 'front' ? 'text-white' : 'text-text-secondary'
            }`}
          >
            Anterior (Front)
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          className={`px-4 py-1.5 rounded-[18px] ${
            bodyView === 'back' ? 'bg-primary shadow-sm shadow-primary' : ''
          }`}
          style={bodyView === 'back' ? { elevation: 2 } : undefined}
          onPress={() => handleViewSwitch('back')}
          activeOpacity={0.8}
        >
          <Text
            className={`font-body-semibold text-[11px] ${
              bodyView === 'back' ? 'text-white' : 'text-text-secondary'
            }`}
          >
            Posterior (Back)
          </Text>
        </TouchableOpacity>
      </View>

      {/* ── SVG Silhouette + Beacon Overlay ── */}
      <View
        className="w-[72%] relative"
        style={{ aspectRatio: VB_W / VB_H }}
        onLayout={(e) => {
          const { width, height } = e.nativeEvent.layout
          setContainerSize({ width, height })
        }}
      >
        <Animated.View style={[{ width: '100%', height: '100%' }, svgAnimStyle]}>
          {bodyView === 'front' ? (
            <FrontSilhouette selected={selectedZone} onPress={handleZonePress} />
          ) : (
            <BackSilhouette selected={selectedZone} onPress={handleZonePress} />
          )}
        </Animated.View>

        {/* Animated Hotspot Beacon */}
        {centroid && containerSize.width > 0 && (
          <HotspotBeacon
            key={`${selectedZone}-${bodyView}`}
            x={centroid.x}
            y={centroid.y}
            svgWidth={containerSize.width}
            svgHeight={containerSize.height}
          />
        )}
      </View>

      {/* ── Selection Status ── */}
      {selectedZone ? (
        <View className="flex-row items-center gap-[7px] bg-[#DDF6FB] border border-[#9EE0EF] rounded-[14px] px-3.5 py-1.5">
          <View className="w-[7px] h-[7px] rounded-full bg-primary" />
          <Text className="text-primary font-body-semibold text-xs">{selectedZone} selected</Text>
        </View>
      ) : (
        <Text className="text-text-subtle font-body text-[11px] text-center">Tap a region on the diagram to select it</Text>
      )}
    </View>
  )
}
