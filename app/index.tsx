import { useRouter } from 'expo-router'
import { useEffect, useRef } from 'react'
import { ActivityIndicator, Text } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useSession } from '@/src/context/SessionContext'

export default function Index() {
  const router = useRouter()
  const { session, isInitializing } = useSession()
  const hasNavigated = useRef(false)

  useEffect(() => {
    if (isInitializing || hasNavigated.current) return

    hasNavigated.current = true
    if (session && (session.role === 'signed_in' || session.role === 'guest')) {
      router.replace('/(tabs)')
    } else {
      router.replace('/onboarding')
    }
  }, [isInitializing, session, router])

  return (
    <SafeAreaView className="flex-1 bg-white items-center justify-center">
      <ActivityIndicator size="large" color="#00687B" />
      <Text className="mt-4 text-base font-body text-text-secondary">
        Starting Varna...
      </Text>
    </SafeAreaView>
  )
}
