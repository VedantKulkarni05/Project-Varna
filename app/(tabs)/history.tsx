import React from 'react';
import { Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const History= () => {
  return (
    <SafeAreaView className="flex-1 items-center justify-center bg-bg-primary">
      <Text className="font-heading text-hero text-text-primary">
        History
      </Text>
    </SafeAreaView>
  );
};

export default History;