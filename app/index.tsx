import { useAuth } from '@clerk/expo'
import { Redirect } from 'expo-router'
import { ActivityIndicator, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

export default function Index() {
  const { isLoaded, isSignedIn } = useAuth()

  if (!isLoaded) {
    return (
      <SafeAreaView className="flex-1 bg-white items-center justify-center">
        <ActivityIndicator size="large" color="#49CBEB" />
        <Text className="mt-4 text-lg font-body text-text-secondary">
          Loading Varna...
        </Text>
      </SafeAreaView>
    )
  }

  return <Redirect href={isSignedIn ? '/(tabs)' : '/onboarding'} />
}