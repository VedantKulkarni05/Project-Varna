import { COLORS } from '@/styles/theme'
import { Ionicons } from '@expo/vector-icons'
import type { ReactNode } from 'react'
import { Text, TouchableOpacity, View } from 'react-native'

interface ScanViewfinderProps {
  children: ReactNode
  isCameraAvailable: boolean
  canUseTorch: boolean
  isTorchOn: boolean
  onToggleTorch: () => void
  canSwitchCamera: boolean
  onSwitchCamera: () => void
  zoom: number
  canZoom: boolean
  onZoomChange: (zoom: number) => void
}

export default function ScanViewfinder({
  children,
  isCameraAvailable,
  canUseTorch,
  isTorchOn,
  onToggleTorch,
  canSwitchCamera,
  onSwitchCamera,
  zoom,
  canZoom,
  onZoomChange,
}: ScanViewfinderProps) {
  return (
    <View className="relative w-full aspect-[4/5] overflow-hidden rounded-[24px] bg-surface-alt">
      {children}

      <View className="absolute inset-4" pointerEvents="none" accessible={false}>
        <View className="absolute top-0 left-0 w-8 h-8 border-l-2 border-t-2 border-primary rounded-tl-lg" />
        <View className="absolute top-0 right-0 w-8 h-8 border-r-2 border-t-2 border-primary rounded-tr-lg" />
        <View className="absolute bottom-0 left-0 w-8 h-8 border-l-2 border-b-2 border-primary rounded-bl-lg" />
        <View className="absolute bottom-0 right-0 w-8 h-8 border-r-2 border-b-2 border-primary rounded-br-lg" />
      </View>

      {isCameraAvailable && (
        <>
          <View className="absolute inset-0 items-center justify-center" pointerEvents="none" accessible={false}>
            <View className="w-[82%] aspect-square items-center justify-center rounded-[32px] border-2 border-dashed border-cyan bg-cyan/[0.06]">
              <View className="w-[124px] h-[124px] items-center justify-center rounded-full border-2 border-cyan/50 bg-cyan/[0.08]">
                <View className="w-24 h-24 items-center justify-center rounded-full bg-cyan/20">
                  <Ionicons name="scan-outline" size={40} color={COLORS.cyan} />
                  <View className="absolute w-3.5 h-3.5 rounded-full border-[3px] border-cyan" />
                </View>
              </View>
              <View className="absolute left-0 right-0 top-1/2 h-0.5 bg-cyan shadow-glow-cyan" />
            </View>
          </View>

          <View className="absolute bottom-4 left-4 right-4 flex-row items-center justify-between">
            <View className="flex-row rounded-full bg-white/90 p-1 gap-1">
              {[1, 2].map((value) => (
                <TouchableOpacity
                  key={value}
                  onPress={() => onZoomChange(value)}
                  disabled={value === 2 && !canZoom}
                  accessibilityRole="button"
                  accessibilityLabel={`${value} times zoom`}
                  accessibilityState={{ selected: zoom === value, disabled: value === 2 && !canZoom }}
                  className={`min-w-[40px] min-h-[40px] items-center justify-center rounded-full ${zoom === value ? 'bg-cyan' : ''} ${value === 2 && !canZoom ? 'opacity-40' : ''}`}
                >
                  <Text className="font-body-semibold text-xs text-text-primary">{value}x</Text>
                </TouchableOpacity>
              ))}
            </View>

            <View className="flex-row gap-2">
              <TouchableOpacity
                onPress={onToggleTorch}
                disabled={!canUseTorch}
                accessibilityRole="button"
                accessibilityLabel={isTorchOn ? 'Turn flashlight off' : 'Turn flashlight on'}
                accessibilityState={{ disabled: !canUseTorch, selected: isTorchOn }}
                className={`w-11 h-11 items-center justify-center rounded-full shadow-card ${isTorchOn ? 'bg-cyan' : 'bg-white'} ${canUseTorch ? '' : 'opacity-50'}`}
              >
                <Ionicons name={isTorchOn ? 'flash' : 'flashlight-outline'} size={22} color={COLORS.textPrimary} />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={onSwitchCamera}
                disabled={!canSwitchCamera}
                accessibilityRole="button"
                accessibilityLabel="Switch between front and back camera"
                accessibilityState={{ disabled: !canSwitchCamera }}
                className={`w-11 h-11 items-center justify-center rounded-full bg-white shadow-card ${canSwitchCamera ? '' : 'opacity-50'}`}
              >
                <Ionicons name="camera-reverse-outline" size={24} color={COLORS.textPrimary} />
              </TouchableOpacity>
            </View>
          </View>
        </>
      )}
    </View>
  )
}
