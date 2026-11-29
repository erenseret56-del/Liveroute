import { Stack } from 'expo-router';
import React from 'react';

import { colors } from '@/constants/theme';

export default function CustomerLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background }, animation: 'slide_from_right', animationDuration: 300 }}>
      <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
      <Stack.Screen name="voice" options={{ animation: 'fade_from_bottom' }} />
    </Stack>
  );
}
