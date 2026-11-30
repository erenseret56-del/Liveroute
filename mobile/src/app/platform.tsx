import { router, useCanGoBack } from 'expo-router';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { PlatformMark } from '@/components/cards/OrderCards';
import { AppText } from '@/components/common/AppText';
import { Wordmark } from '@/components/common/Brand';
import { Icon } from '@/components/common/Icon';
import { FadeIn, Header, Screen } from '@/components/common/Layout';
import { PressableScale } from '@/components/common/PressableScale';
import { Notice, Tag } from '@/components/common/Surfaces';
import { colors, elevation, radius, spacing } from '@/constants/theme';
import { PLATFORMS } from '@/constants/platforms';
import { useApp } from '@/contexts/AppContext';
import { useData } from '@/contexts/DataContext';
import { useToast } from '@/contexts/ToastContext';
import { CONNECTION_LABEL, getAdapter } from '@/services/platforms/adapter';
import type { PlatformId, PlatformInfo } from '@/types';

function PlatformCard({ p, active, orders, onPress }: { p: PlatformInfo; active: boolean; orders: number; onPress: () => void }) {
  const adapter = getAdapter(p.id);
  return (
    <PressableScale
      onPress={onPress}
      haptic
      scaleTo={0.985}
      accessibilityRole="radio"
      accessibilityState={{ selected: active }}
      accessibilityLabel={`Select ${p.name}`}
      style={[styles.card, elevation.soft, active && { borderColor: colors.navy, borderWidth: 1.5 }]}
    >
      <View style={styles.cardTop}>
        <PlatformMark platform={p.id} size={56} />
        <View style={{ flex: 1, gap: 4 }}>
          <AppText variant="headline" style={{ fontSize: 22, lineHeight: 28 }}>
            {p.name}
          </AppText>
          <AppText variant="callout" color="textSecondary">
            {p.description}
          </AppText>
        </View>
        {active ? (
          <View style={styles.check}>
            <Icon name="check" size={16} color="white" />
          </View>
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
        <Tag label={CONNECTION_LABEL[adapter.connection]} tone={adapter.connection === 'connected' ? 'success' : 'warning'} icon={adapter.connection === 'connected' ? 'link' : 'play-circle'} />
        <Tag label={`${orders} active order${orders === 1 ? '' : 's'}`} tone="neutral" icon="package" />
      </View>
      <View style={styles.cta}>
        <AppText variant="bodyMedium" color="navy" weight="semibold">
          {active ? 'Selected — continue' : `Select ${p.name}`}
        </AppText>
        <Icon name="arrow-right" size={18} color="navy" />
      </View>
    </PressableScale>
  );
}

/** Choose which delivery platform LiveRoute assists with. */
export default function PlatformSelect() {
  const app = useApp();
  const data = useData();
  const toast = useToast();
  const canGoBack = useCanGoBack();
  const switching = !!app.platform && canGoBack;

  const choose = (id: PlatformId) => {
    app.setPlatform(id);
    if (switching) toast(`Switched to ${PLATFORMS.find((p) => p.id === id)?.name}`, 'success');
    router.replace('/home');
  };

  return (
    <Screen edges={['top', 'bottom']}>
      {switching ? (
        <Header overline="Delivery platform" title="Switch platform" subtitle="Active orders, matching and history follow the platform you select." />
      ) : (
        <FadeIn style={{ paddingTop: spacing.lg, gap: spacing.md }}>
          <Wordmark size={22} />
          <AppText variant="display" style={{ marginTop: spacing.xl }}>
            Which platform are{'\n'}you delivering for?
          </AppText>
          <AppText variant="body" color="textSecondary">
            LiveRoute works alongside your delivery app. Customers stay on their app — you use LiveRoute to understand their calls and find the door.
          </AppText>
        </FadeIn>
      )}
      <View style={{ gap: spacing.md, marginTop: spacing.xl }}>
        {PLATFORMS.map((p, i) => (
          <FadeIn key={p.id} index={i + 2}>
            <PlatformCard p={p} active={app.platform === p.id} orders={data.activeOrders(p.id).length} onPress={() => choose(p.id)} />
          </FadeIn>
        ))}
      </View>
      <FadeIn index={6} style={{ marginTop: spacing.lg }}>
        <Notice
          tone="neutral"
          icon="info"
          title="About platform data"
          body="Selecting a platform does not give LiveRoute access to its order data. Real orders need an authorised partner integration; until then, each platform uses a clearly labelled demo adapter with sample orders."
        />
      </FadeIn>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.white, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.border, padding: spacing.xl, gap: spacing.lg },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  check: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.navy, alignItems: 'center', justifyContent: 'center' },
  cta: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.border },
});
