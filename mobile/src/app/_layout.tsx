import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, useFonts } from '@expo-google-fonts/inter';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { colors } from '@/constants/theme';
import { AppProvider } from '@/contexts/AppContext';
import { DataProvider } from '@/contexts/DataContext';
import { CallProvider } from '@/contexts/CallContext';
import { ToastProvider } from '@/contexts/ToastContext';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [loaded, error] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold });

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync().catch(() => {});
  }, [loaded, error]);

  if (!loaded && !error) return <View style={{ flex: 1, backgroundColor: colors.background }} />;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.background }}>
      <SafeAreaProvider>
        <AppProvider>
          <DataProvider>
            <CallProvider>
              <ToastProvider>
                <StatusBar style="dark" />
                <Stack
                  screenOptions={{
                    headerShown: false,
                    contentStyle: { backgroundColor: colors.background },
                    animation: 'fade_from_bottom',
                    animationDuration: 280,
                  }}
                >
                  <Stack.Screen name="index" options={{ animation: 'fade' }} />
                  <Stack.Screen name="onboarding" options={{ animation: 'fade' }} />
                  <Stack.Screen name="platform" options={{ animation: 'fade' }} />
                  <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
                  <Stack.Screen name="match" options={{ animation: 'slide_from_right' }} />
                  <Stack.Screen name="order/[id]" options={{ animation: 'slide_from_right' }} />
                  <Stack.Screen name="navigate/[id]" options={{ animation: 'fade_from_bottom', gestureEnabled: false }} />
                  <Stack.Screen name="arrival/[id]" options={{ animation: 'fade_from_bottom' }} />
                  <Stack.Screen name="complete/[id]" options={{ animation: 'fade', gestureEnabled: false }} />
                  <Stack.Screen name="correction/[id]" options={{ animation: 'slide_from_right' }} />
                  <Stack.Screen name="memory/index" options={{ animation: 'slide_from_right' }} />
                  <Stack.Screen name="memory/[id]" options={{ animation: 'slide_from_right' }} />
                  <Stack.Screen name="corrections" options={{ animation: 'slide_from_right' }} />
                  <Stack.Screen name="translate" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
                  <Stack.Screen name="settings" options={{ animation: 'slide_from_right' }} />
                </Stack>
              </ToastProvider>
            </CallProvider>
          </DataProvider>
        </AppProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
