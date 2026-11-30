import { router } from 'expo-router';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { Wordmark } from '@/components/common/Brand';
import { Icon, type IconName } from '@/components/common/Icon';
import { RoleIllustration } from '@/components/common/Illustrations';
import { FadeIn, Screen } from '@/components/common/Layout';
import { PressableScale } from '@/components/common/PressableScale';
import { colors, elevation, radius, spacing } from '@/constants/theme';
import { useApp } from '@/contexts/AppContext';
import type { Role } from '@/types';

function RoleCard({ role, icon, title, body, cta, onPress }: { role: Role; icon: IconName; title: string; body: string; cta: string; onPress: () => void }) {
  return (
    <PressableScale onPress={onPress} haptic style={[styles.card, elevation.soft]} accessibilityLabel={cta} scaleTo={0.985}>
      <View style={styles.cardTop}>
        <RoleIllustration kind={role} />
        <View style={styles.iconBadge}>
          <Icon name={icon} size={16} color="navy" />
        </View>
      </View>
      <View style={{ gap: 6 }}>
        <AppText variant="headline" style={{ fontSize: 22, lineHeight: 28 }}>
          {title}
        </AppText>
        <AppText variant="body" color="textSecondary">
          {body}
        </AppText>
      </View>
      <View style={styles.cta}>
        <AppText variant="bodyMedium" color="navy" weight="semibold">
          {cta}
        </AppText>
        <Icon name="arrow-right" size={18} color="navy" />
      </View>
    </PressableScale>
  );
}

export default function RoleSelect() {
  const { setRole, update } = useApp();

  const choose = (r: Role) => {
    update({ role: r, onboarded: true });
    setRole(r);
    router.replace(r === 'customer' ? '/customer/home' : '/agent/dashboard');
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <FadeIn style={{ paddingTop: spacing.lg, gap: spacing.md }}>
        <Wordmark size={22} />
        <AppText variant="display" style={{ marginTop: spacing.xl }}>
          How will you use{'\n'}LiveRoute today?
        </AppText>
        <AppText variant="body" color="textSecondary">
          You can switch roles at any time from your profile — handy for demonstrating both sides on one device.
        </AppText>
      </FadeIn>
      <View style={{ gap: spacing.md, marginTop: spacing.xl }}>
        <FadeIn index={2}>
          <RoleCard role="customer" icon="user" title="Customer" body="Share your location and describe your doorstep." cta="Continue as Customer" onPress={() => choose('customer')} />
        </FadeIn>
        <FadeIn index={3}>
          <RoleCard role="agent" icon="navigation" title="Delivery Agent" body="Receive intelligent doorstep navigation." cta="Continue as Agent" onPress={() => choose('agent')} />
        </FadeIn>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.white, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.border, padding: spacing.xl, gap: spacing.lg },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  iconBadge: { width: 36, height: 36, borderRadius: 12, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  cta: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.border },
});
