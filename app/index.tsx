import { useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { ActivityIndicator, Text } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { getLocalSession } from '@/src/storage'

export default function Index() {
  const router = useRouter()
  const [hasNavigated, setHasNavigated] = useState(false)

  useEffect(() => {
    let active = true

    async function evaluateLocalBoot() {
      try {
        const session = await getLocalSession()
        if (!active || hasNavigated) return

        setHasNavigated(true)
        if (
          session &&
          (session.role === 'signed_in' || session.role === 'guest')
        ) {
          router.replace('/(tabs)')
        } else {
          router.replace('/onboarding')
        }
      } catch (err) {
        console.warn('[Index] Boot evaluation error:', err)
        if (active && !hasNavigated) {
          setHasNavigated(true)
          router.replace('/onboarding')
        }
      }
    }

    void evaluateLocalBoot()

    return () => {
      active = false
    }
  }, [hasNavigated, router])

  return (
    <SafeAreaView className="flex-1 bg-white items-center justify-center">
      <ActivityIndicator size="large" color="#00687B" />
      <Text className="mt-4 text-base font-body text-text-secondary">
        Starting Varna...
      </Text>
    </SafeAreaView>
  )
}
