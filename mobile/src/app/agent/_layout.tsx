import { Stack } from 'expo-router';
import React from 'react';

import { colors } from '@/constants/theme';

export default function AgentLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background }, animation: 'slide_from_right', animationDuration: 300 }}>
      <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
      <Stack.Screen name="navigate/[id]" options={{ animation: 'fade_from_bottom', gestureEnabled: false }} />
      <Stack.Screen name="arrival/[id]" options={{ animation: 'fade_from_bottom' }} />
      <Stack.Screen name="complete/[id]" options={{ animation: 'fade', gestureEnabled: false }} />
    </Stack>
  );
}
