import { DATABASE_NAME, cleanupOrphanPhotos, initializeDatabase } from '@/src/storage';
import { tokenCache } from '@/src/utils/cache';
import { ClerkProvider, useAuth, useUser } from '@clerk/expo';
import { resourceCache } from '@clerk/expo/resource-cache';
import { SessionProvider, useSession } from '@/src/context/SessionContext';
import { useFonts } from 'expo-font';
import { Stack, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useSQLiteContext, SQLiteProvider } from 'expo-sqlite';
import { useEffect } from 'react';
import { Platform, StatusBar, Text, View } from 'react-native';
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

const publishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY || ''

/**
 * Runs once per app launch after the database is ready.
 * Lists every scan ID currently in the database and removes any photo
 * folder whose ID is not among them (orphans from crashed saves).
 */
function OrphanPhotoCleanup() {
  const db = useSQLiteContext();

  useEffect(() => {
    let cancelled = false;

    async function run() {
      try {
        const rows = await db.getAllAsync<{ id: string }>(
          'SELECT id FROM scans WHERE deletedAt IS NULL',
        );
        if (cancelled) return;
        const knownIds = rows.map((r) => r.id);
        await cleanupOrphanPhotos(knownIds);
      } catch (err) {
        // Cleanup is best-effort; never crash the app over it.
        console.warn('[Layout] Orphan photo cleanup failed:', err);
      }
    }

    run();
    return () => { cancelled = true; };
  }, [db]);

  return null;
}

/**
 * Silently synchronizes Clerk's cloud session with our encrypted LocalAuthSession.
 * Runs non-blocking in the background. Never interrupts or freezes the UI.
 */
function AuthSyncBridge() {
  const { isLoaded, isSignedIn, userId } = useAuth();
  const { user } = useUser();
  const { session, setSignedInSession, signOutSession } = useSession();

  useEffect(() => {
    if (!isLoaded) return;

    if (isSignedIn && userId && user) {
      const email = user.primaryEmailAddress?.emailAddress ?? null;
      const fullName =
        user.fullName ||
        [user.firstName, user.lastName].filter(Boolean).join(' ') ||
        null;
      const username = user.username ?? null;

      if (
        session?.role !== 'signed_in' ||
        session.userId !== userId ||
        session.email !== email ||
        session.fullName !== fullName ||
        session.username !== username
      ) {
        void setSignedInSession({
          id: userId,
          email,
          fullName,
          username,
        });
      }
    } else if (isLoaded && !isSignedIn && session?.role === 'signed_in') {
      // Remote revocation detected while online: clear local session badge
      void signOutSession();
    }
  }, [isLoaded, isSignedIn, userId, user, session, setSignedInSession, signOutSession]);

  return null;
}

/**
 * Listens for notification interaction responses (tap) and deep-links
 * the user directly into the relevant scan detail screen.
 */
function NotificationResponseBridge() {
  const router = useRouter();

  useEffect(() => {
    let subscription: { remove: () => void } | null = null;
    let isMounted = true;

    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const Notifications = require('expo-notifications');

      // 1. Cold start launch from notification tap
      Notifications.getLastNotificationResponseAsync()
        .then((response: { notification?: { request?: { content?: { data?: Record<string, unknown> } } } } | null) => {
          if (!isMounted || !response) return;
          const data = response?.notification?.request?.content?.data;
          if (data?.scanId && typeof data.scanId === 'string') {
            router.push({ pathname: '/scan/[id]', params: { id: data.scanId } } as any);
          } else if (data?.type === 'lesion_followup') {
            router.push('/reminders' as any);
          }
          Notifications.clearLastNotificationResponseAsync().catch(() => {});
        })
        .catch(() => {});

      // 2. Foreground / background notification tap
      subscription = Notifications.addNotificationResponseReceivedListener(
        (response: { notification?: { request?: { content?: { data?: Record<string, unknown> } } } }) => {
          const data = response?.notification?.request?.content?.data;
          if (data?.scanId && typeof data.scanId === 'string') {
            router.push({ pathname: '/scan/[id]', params: { id: data.scanId } } as any);
          } else if (data?.type === 'lesion_followup') {
            router.push('/reminders' as any);
          }
        },
      );
    } catch {
      // Gracefully ignore in non-native or testing environments
    }

    return () => {
      isMounted = false;
      subscription?.remove();
    };
  }, [router]);

  return null;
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
      <OrphanPhotoCleanup />
      <ClerkProvider
        publishableKey={publishableKey}
        tokenCache={tokenCache}
        __experimental_resourceCache={resourceCache}
      >
        <SessionProvider>
          <AuthSyncBridge />
          <NotificationResponseBridge />
          <SafeAreaProvider>
            <StatusBar
              barStyle='dark-content'
              backgroundColor='transparent'
              translucent={true}
            />
            <Stack screenOptions={{ headerShown: false }} />
          </SafeAreaProvider>
        </SessionProvider>
      </ClerkProvider>
    </SQLiteProvider>
  );
}
