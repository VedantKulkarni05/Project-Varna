import { DATABASE_NAME, cleanupOrphanPhotos, initializeDatabase } from '@/src/storage';
import { tokenCache } from '@/src/utils/cache';
import { ClerkProvider } from '@clerk/expo';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useSQLiteContext, SQLiteProvider } from 'expo-sqlite';
import { useEffect } from 'react';
import { StatusBar, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import '@/global.css';

SplashScreen.preventAutoHideAsync()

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
      <ClerkProvider publishableKey={publishableKey} tokenCache={tokenCache}>
        <SafeAreaProvider>
          <StatusBar
            barStyle='dark-content'
            backgroundColor='transparent'
            translucent={true}
          />
          <Stack screenOptions={{ headerShown: false }} />
        </SafeAreaProvider>
      </ClerkProvider>
    </SQLiteProvider>
  );
}
