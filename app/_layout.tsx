import { SyncProvider } from '@/src/sync/SyncProvider'
import { staging } from '@/src/sync/staging'
import Constants from 'expo-constants'
import { DATABASE_NAME, cleanupOrphanPhotos, initializeDatabase, listScanIds, retryPrivacyCleanup, getScanById, listScans, mergeGuestScans } from '@/src/storage';
import { tokenCache } from '@/src/utils/cache';
import { ClerkProvider } from '@clerk/expo';
import { resourceCache } from '@clerk/expo/resource-cache';
import { SessionProvider, useSession } from '@/src/context/SessionContext';
import { useFonts } from 'expo-font';
import { Stack, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useSQLiteContext, SQLiteProvider } from 'expo-sqlite';
import { useEffect, useRef, useState } from 'react';
import { sweepScanCache } from '@/src/storage/photos/scanFiles';
import { withScanFiles } from '@/src/storage/photos/scanFileOperations';
import { reconcileFollowupAlarms } from '@/src/notifications/notificationService';
import { sweepExportFiles } from '@/src/storage/dataExportDriver';
import { Alert, AppState, ActivityIndicator, Platform, Pressable, StatusBar, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import '@/global.css';

SplashScreen.preventAutoHideAsync()

try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const Notifications = require('expo-notifications')
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  })

  if (Platform.OS === 'android') {
    Notifications.setNotificationChannelAsync('default', {
      name: 'Skin Check Reminders',
      description: 'Follow-up reminders for skin lesion monitoring',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#087C94',
      sound: 'default',
    }).catch(() => {})
  }
} catch {
  // Ignored in non-native harnesses
}

const publishableKey = staging
  ? Constants.expoConfig?.extra?.syncClerkKey
  : process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY || ''

function OwnerNavigation() {
  const db = useSQLiteContext()
  const router = useRouter()
  const { ownerKey, activeOwnerId, isSignedIn, isInitializing, isCurrentOwner, signOutPending, signOutSession } = useSession()
  const [retrying, setRetrying] = useState(false)
  const [filesReady, setFilesReady] = useState(false)
  const offeredTo = useRef<string | null>(null)

  useEffect(() => {
    let mounted = true
    void withScanFiles(async () => {
      await sweepScanCache()
      await cleanupOrphanPhotos(await listScanIds(db))
    }).catch(() => {}).finally(() => {
      if (mounted) setFilesReady(true)
    })
    const retry = () => {
      void retryPrivacyCleanup(db).catch(() => {})
      void reconcileFollowupAlarms(db).catch(() => {})
      void sweepExportFiles().catch(() => {})
    }
    retry()
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') retry()
    })
    return () => { mounted = false; listener.remove() }
  }, [db])

  useEffect(() => {
    if (!isSignedIn || !ownerKey) {
      offeredTo.current = null
      return
    }
    if (offeredTo.current === ownerKey) return
    let cancelled = false
    void listScans(db, { ownerId: '' }).then((scans) => {
      if (cancelled || !isCurrentOwner() || !scans.length) return
      offeredTo.current = ownerKey
      Alert.alert('Move guest data?', 'Move guest scans and linked reminders on this phone to your signed-in account?', [
        { text: 'Keep separate', style: 'cancel' },
        { text: 'Move guest data', onPress: () => {
          if (!isCurrentOwner()) return
          void mergeGuestScans(db, activeOwnerId, isCurrentOwner).then((moved) => {
            if (moved > 0 && isCurrentOwner()) router.replace('/(tabs)/history')
          }).catch(() => Alert.alert('Could not move guest data', 'Guest records are still available in guest mode.'))
        } },
      ])
    }).catch(() => {})
    return () => { cancelled = true }
  }, [db, activeOwnerId, ownerKey, isSignedIn, isCurrentOwner, router])

  useEffect(() => {
    if (!filesReady || !ownerKey) return
    let mounted = true
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const notifications = require('expo-notifications') as typeof import('expo-notifications')
    const open = async (response: import('expo-notifications').NotificationResponse) => {
      const { scanId, type } = response.notification.request.content.data
      if (type !== 'lesion_followup' || typeof scanId !== 'string') return
      const record = await getScanById(db, scanId, activeOwnerId)
      if (mounted && isCurrentOwner() && record) router.push({ pathname: '/scan/[id]', params: { id: record.id } })
    }
    const handle = (response: import('expo-notifications').NotificationResponse) => {
      void open(response).catch(() => {}).finally(() => notifications.clearLastNotificationResponseAsync().catch(() => {}))
    }
    const pending = notifications.getLastNotificationResponse()
    if (pending) handle(pending)
    const subscription = notifications.addNotificationResponseReceivedListener(handle)
    return () => { mounted = false; subscription.remove() }
  }, [db, filesReady, ownerKey, activeOwnerId, isCurrentOwner, router])

  if (isInitializing || !filesReady) return (
    <View className="flex-1 items-center justify-center bg-white"><ActivityIndicator /></View>
  )
  if (signOutPending) return (
    <View className="flex-1 items-center justify-center bg-white p-6">
      <Text className="font-body-semibold text-text-primary mb-4">Finish signing out to unlock Varna.</Text>
      <Pressable
        accessibilityRole="button"
        disabled={retrying}
        className="rounded-full bg-primary px-5 py-3"
        onPress={() => {
          setRetrying(true)
          void signOutSession().catch(() => {
            Alert.alert('Sign-out incomplete', 'Try again when the device is online.')
          }).finally(() => setRetrying(false))
        }}
      >
        <Text className="font-body-semibold text-white">{retrying ? 'Signing out…' : 'Retry sign-out'}</Text>
      </Pressable>
    </View>
  )
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="onboarding" />
      <Stack.Screen name="(auth)" />
      <Stack.Protected guard={ownerKey !== null}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="scan/[id]" />
        <Stack.Screen name="compare-scans" />
        <Stack.Screen name="symptom-checker" />
        <Stack.Screen name="reminders" />
      </Stack.Protected>
    </Stack>
  )
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    CormorantGaramond_700Bold_Italic: require('../assets/fonts/CormorantGaramond-BoldItalic.ttf'),
    CormorantGaramond_500Medium: require('../assets/fonts/CormorantGaramond-Medium.ttf'),
    PlusJakartaSans_400Regular: require('../assets/fonts/PlusJakartaSans-Regular.ttf'),
    PlusJakartaSans_600SemiBold: require('../assets/fonts/PlusJakartaSans-SemiBold.ttf'),
  })

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync()
    }
  }, [fontsLoaded, fontError])

  if (!fontsLoaded && !fontError) {
    return null
  }

  if (!publishableKey) {
    return (
      <SafeAreaProvider>
        <StatusBar barStyle="dark-content" />
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: '#FFFFFF' }}>
          <Text style={{ fontSize: 20, fontWeight: '700', color: '#191C1D', marginBottom: 12 }}>
            Configuration Required
          </Text>
          <Text style={{ fontSize: 14, color: '#526166', textAlign: 'center', lineHeight: 20 }}>
            Missing EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY. Please set this variable in your .env file to enable authentication.
          </Text>
        </View>
      </SafeAreaProvider>
    )
  }

  return (
    <SQLiteProvider databaseName={DATABASE_NAME} onInit={initializeDatabase}>
      <ClerkProvider
        publishableKey={publishableKey}
        tokenCache={tokenCache}
        __experimental_resourceCache={resourceCache}
      >
        <SessionProvider>
          <SafeAreaProvider>
            <StatusBar
              barStyle='dark-content'
              backgroundColor='transparent'
              translucent={true}
            />
            <SyncProvider><OwnerNavigation /></SyncProvider>
          </SafeAreaProvider>
        </SessionProvider>
      </ClerkProvider>
    </SQLiteProvider>
  );
}
