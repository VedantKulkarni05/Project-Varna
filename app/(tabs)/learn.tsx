import React from 'react';
import { Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const Learn = () => {
  return (
    <SafeAreaView className="flex-1 items-center justify-center bg-bg-primary">
      <Text className="font-heading text-hero text-text-primary">
        Learn
      </Text>
    </SafeAreaView>
  );
};

export default Learn;