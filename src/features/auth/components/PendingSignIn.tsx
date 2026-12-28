import { pendingSignInMessage } from '@/src/auth/passwordFlow'
import { useRef, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

interface PendingSignInProps {
  task: string
  onRestart: () => Promise<void>
  onGuest: () => Promise<void>
}

export function PendingSignIn({ task, onRestart, onGuest }: PendingSignInProps) {
  const inFlight = useRef(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const actionLabel = task === 'reset-password' ? 'Reset password' : 'Restart sign-in'

  const run = async (action: () => Promise<void>, errorMessage: string) => {
    if (inFlight.current) return
    inFlight.current = true
    setBusy(true)
    setError('')
    try {
      await action()
    } catch {
      setError(errorMessage)
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }

  return (
    <SafeAreaView className="flex-1 justify-center bg-[#F7FAF9] px-xl">
      <View className="gap-md">
        <Text accessibilityRole="header" className="font-heading text-hero text-text-primary">Sign-in incomplete</Text>
        <Text className="font-body text-body text-text-secondary">{pendingSignInMessage(task)}</Text>
        {error ? (
          <Text accessibilityLiveRegion="polite" className="font-body text-sm text-red-600">{error}</Text>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: busy, busy }}
          className="items-center rounded-2xl bg-primary p-md disabled:opacity-50"
          disabled={busy}
          onPress={() => { void run(onRestart, 'Check your connection and try again.') }}
        >
          <Text className="font-body-semibold text-white">
            {actionLabel}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          className="items-center p-sm disabled:opacity-50"
          disabled={busy}
          onPress={() => { void run(onGuest, 'Guest mode could not start. Please try again.') }}
        >
          <Text className="font-body-semibold text-text-link">Continue as guest</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  )
}
