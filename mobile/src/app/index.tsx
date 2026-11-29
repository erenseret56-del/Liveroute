import { router } from 'expo-router';
import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { AppText } from '@/components/common/AppText';
import { LogoMark, Wordmark } from '@/components/common/Brand';
import { FadeIn } from '@/components/common/Layout';
import { colors, spacing } from '@/constants/theme';
import { useApp } from '@/contexts/AppContext';
import { useData } from '@/contexts/DataContext';

/** Splash: route mark draws itself, wordmark fades in, then routes to the right place. */
export default function Splash() {
  const app = useApp();
  const data = useData();
  const reduced = useReducedMotion();

  useEffect(() => {
    if (!app.hydrated || !data.hydrated) return;
    const t = setTimeout(
      () => {
        if (!app.onboarded) router.replace('/onboarding');
        else if (app.role === 'customer') router.replace('/customer/home');
        else if (app.role === 'agent') router.replace('/agent/dashboard');
        else router.replace('/role');
      },
      reduced ? 400 : 1900,
    );
    return () => clearTimeout(t);
  }, [app.hydrated, data.hydrated, app.onboarded, app.role, reduced]);

  return (
    <View style={styles.root} accessibilityLabel="LiveRoute. Every voice finds its destination.">
      <View style={{ alignItems: 'center', gap: spacing.lg }}>
        <LogoMark size={88} animated />
        <FadeIn delay={700} duration={700} offset={6} style={{ alignItems: 'center', gap: 10 }}>
          <Wordmark size={34} />
          <AppText variant="callout" color="textSecondary" style={{ letterSpacing: 0.2 }}>
            Every voice finds its destination.
          </AppText>
        </FadeIn>
      </View>
      <FadeIn delay={1200} duration={600} offset={0} style={styles.foot}>
        <View style={styles.rule} />
        <AppText variant="overline" color="textTertiary">
          Voice-to-route delivery
        </AppText>
      </FadeIn>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' },
  foot: { position: 'absolute', bottom: 56, alignItems: 'center', gap: 12 },
  rule: { width: 28, height: 1.5, backgroundColor: colors.champagne },
});
