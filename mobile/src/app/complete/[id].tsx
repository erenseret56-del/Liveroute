import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { Button } from '@/components/common/Button';
import { Divider, FadeIn, Screen } from '@/components/common/Layout';
import { Card, EmptyState } from '@/components/common/Surfaces';
import { SuccessCheck } from '@/components/common/SuccessCheck';
import { spacing } from '@/constants/theme';
import { useData } from '@/contexts/DataContext';
import { getPlatform } from '@/constants/platforms';
import { directionsForOrder } from '@/services/memory/memory';
import { formatCurrency, formatTime } from '@/utils/format';

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, gap: spacing.md }}>
      <AppText variant="callout" color="textSecondary">
        {label}
      </AppText>
      <AppText variant="bodyMedium" style={{ flexShrink: 1, textAlign: 'right' }}>
        {value}
      </AppText>
    </View>
  );
}

export default function DeliveryComplete() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const data = useData();
  const d = data.getOrder(id);
  const memory = d ? data.memoryFor(d) : undefined;
  const s = d ? directionsForOrder(d, memory).structured : undefined;

  if (!d)
    return (
      <Screen>
        <EmptyState icon="package" title="Order not found" action={<Button title="Dashboard" full={false} onPress={() => router.replace('/home')} />} />
      </Screen>
    );

  const mins = d.pickedUpAt && d.deliveredAt ? Math.max(1, Math.round((new Date(d.deliveredAt).getTime() - new Date(d.pickedUpAt).getTime()) / 60000)) : null;

  return (
    <Screen
      edges={['top', 'bottom']}
      footer={
        <View style={{ gap: spacing.xs }}>
          <Button title="Record feedback for next agent" icon="mic" onPress={() => router.replace(`/correction/${d.id}`)} />
          <Button title="Return to dashboard" variant="secondary" onPress={() => router.dismissTo('/home')} />
        </View>
      }
    >
      <View style={{ alignItems: 'center', gap: spacing.md, paddingTop: spacing.xxl }}>
        <SuccessCheck size={108} />
        <FadeIn index={4} style={{ alignItems: 'center', gap: 6 }}>
          <AppText variant="display" align="center">
            Delivery completed
          </AppText>
          <AppText variant="body" color="textSecondary" align="center">
            {d.orderCode} delivered to {d.customerRef} at {formatTime(d.deliveredAt)}.
          </AppText>
        </FadeIn>
      </View>
      <FadeIn index={6} style={{ marginTop: spacing.xl }}>
        <Card padded={false} style={{ paddingHorizontal: spacing.lg, paddingVertical: spacing.xs }}>
          <Row label="Completed at" value={formatTime(d.deliveredAt)} />
          <Divider />
          <Row label="Platform" value={getPlatform(d.platform).name} />
          <Divider />
          <Row label="Address" value={d.addressText} />
          <Divider />
          <Row label="Landmark" value={s?.landmarks[0] ?? d.landmarks[0] ?? '—'} />
          <Divider />
          <Row label="Items" value={d.itemsSummary} />
          <Divider />
          <Row label="Time since pickup" value={mins ? `${mins} min` : '—'} />
          <Divider />
          <Row label="Earnings" value={formatCurrency(d.earnings)} />
        </Card>
        <AppText variant="caption" color="textSecondary" align="center" style={{ marginTop: spacing.md }}>
          Was anything different on the ground? A 10-second voice note helps the next partner — on any platform — find this door first time.
        </AppText>
      </FadeIn>
    </Screen>
  );
}
