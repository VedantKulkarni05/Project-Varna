import { useAuth } from '@clerk/expo'
import { Tabs } from 'expo-router'
import { ActivityIndicator, View } from 'react-native'
import CustomTabBar from '@/components/CustomTabBar'
import '@/global.css'

export default function TabsLayout() {
  const { isLoaded } = useAuth()

  if (!isLoaded) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" />
      </View>
    )
  }

  return (
    <Tabs
      tabBar={(props) => <CustomTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tabs.Screen name='index' options={{ title: 'Home' }} />
      <Tabs.Screen name='scan' options={{ title: 'Scan' }} />
      <Tabs.Screen name='history' options={{ title: 'History' }} />
      <Tabs.Screen name='learn' options={{ title: 'Learn' }} />
      <Tabs.Screen name='profile' options={{ title: 'Profile' }} />
    </Tabs>
  )
}