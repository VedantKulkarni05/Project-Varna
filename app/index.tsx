import { Redirect } from 'expo-router'
import { useEffect, useState } from 'react'
import { ActivityIndicator, Text } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useSession } from '@/src/context/SessionContext'
import { getStartupRoute } from '@/src/auth/sessionPolicy'

export default function Index() {
  const session = useSession()
  const [showWelcomeWhileLoading, setShowWelcomeWhileLoading] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => setShowWelcomeWhileLoading(true), 3000)
    return () => clearTimeout(timer)
  }, [])

  const destination = getStartupRoute({ ...session, showWelcomeWhileLoading })
  if (destination) return <Redirect href={destination} />

  return (
    <SafeAreaView className="flex-1 bg-white items-center justify-center">
      <ActivityIndicator size="large" color="#00687B" />
      <Text className="mt-4 text-base font-body text-text-secondary">
        Starting Varna...
      </Text>
    </SafeAreaView>
  )
}
