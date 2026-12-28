import { Tabs } from 'expo-router'
import CustomTabBar from '@/src/components/navigation/CustomTabBar'
import '@/global.css'

export default function TabsLayout() {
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