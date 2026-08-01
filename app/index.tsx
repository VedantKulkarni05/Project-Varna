import { useRouter } from 'expo-router';
import React, { useEffect } from 'react';
import { View, ActivityIndicator, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function Index() {
  const router = useRouter();
  const animationRef = React.useRef(null);

  useEffect(() => {
    // In a real app, this would be your splash animation (e.g., Lottie)
    // For now, it just navigates after a delay
    const timer = setTimeout(() => {
      router.replace('/onboarding');
    }, 2000); // 2 second splash

    return () => clearTimeout(timer);
  }, [router]);

  return (
    <SafeAreaView style={{ flex: 1 }} className="flex-1 bg-white justify-center items-center">
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }} className="items-center">
        <ActivityIndicator size="large" color="#49CBEB" />
        <Text style={{ marginTop: 16 }} className="mt-4 text-lg font-body text-text-secondary">
          Loading Varna...
        </Text>
      </View>
    </SafeAreaView>
  );
}