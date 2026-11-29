import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { Icon, type IconName } from '@/components/common/Icon';
import { Card, DemoBadge, ProgressBar, Tag, type Tone } from '@/components/common/Surfaces';
import { colors, spacing } from '@/constants/theme';
import { STATUS_ORDER } from '@/contexts/DataContext';
import type { Delivery, DeliveryStatus, SavedAddress } from '@/types';
import { formatDistance, formatTime } from '@/utils/format';

export const STATUS_META: Record<DeliveryStatus, { label: string; short: string; tone: Tone; icon: IconName; customer: string }> = {
  confirmed: { label: 'Order confirmed', short: 'Confirmed', tone: 'neutral', icon: 'check', customer: 'Your order is confirmed.' },
  assigned: { label: 'Agent assigned', short: 'Assigned', tone: 'info', icon: 'user-check', customer: 'A delivery partner has been assigned.' },
  picked_up: { label: 'Picked up', short: 'Picked up', tone: 'info', icon: 'package', customer: 'Your order has been picked up.' },
  approaching: { label: 'On the way', short: 'On the way', tone: 'info', icon: 'navigation', customer: 'Your delivery partner is on the way.' },
  near: { label: 'Near your door', short: 'Arriving', tone: 'champagne', icon: 'map-pin', customer: 'Your delivery is about 2 minutes away.' },
  delivered: { label: 'Delivered', short: 'Delivered', tone: 'success', icon: 'check-circle', customer: 'Delivered. Thank you!' },
};

export function statusProgress(s: DeliveryStatus) {
  return STATUS_ORDER.indexOf(s) / (STATUS_ORDER.length - 1);
}

export function DeliveryCard({ delivery, address, onPress, perspective }: { delivery: Delivery; address?: SavedAddress; onPress?: () => void; perspective: 'customer' | 'agent' }) {
  const meta = STATUS_META[delivery.status];
  return (
    <Card onPress={onPress} accessibilityLabel={`${delivery.orderId}, ${meta.label}`}>
      <View style={styles.row}>
        <View style={{ flex: 1, gap: 4 }}>
          <View style={styles.tags}>
            <Tag label={meta.short} tone={meta.tone} icon={meta.icon} />
            {delivery.isDemo ? <DemoBadge /> : null}
          </View>
          <AppText variant="subtitle" numberOfLines={1}>
            {perspective === 'agent' ? delivery.customerName : address?.label ?? 'Delivery'}
            <AppText variant="callout" color="textSecondary">
              {'  ·  '}
              {delivery.orderId}
            </AppText>
          </AppText>
          <AppText variant="callout" color="textSecondary" numberOfLines={1}>
            {address ? `${address.structured.landmarks[0] ?? 'No landmark'} · ${address.areaLine}` : 'Address unavailable'}
          </AppText>
        </View>
        {onPress ? <Icon name="chevron-right" size={18} color="textTertiary" /> : null}
      </View>
      {delivery.status !== 'delivered' ? (
        <View style={{ marginTop: spacing.md, gap: 8 }}>
          <ProgressBar progress={statusProgress(delivery.status)} />
          <View style={styles.row}>
            <AppText variant="caption" color="textSecondary">
              {delivery.itemsSummary}
            </AppText>
            <AppText variant="caption" color="textSecondary">
              {delivery.remainingMeters != null && delivery.status !== 'assigned' ? `${formatDistance(delivery.remainingMeters)} away` : `Assigned ${formatTime(delivery.assignedAt)}`}
            </AppText>
          </View>
        </View>
      ) : (
        <AppText variant="caption" color="textSecondary" style={{ marginTop: spacing.xs }}>
          Delivered at {formatTime(delivery.deliveredAt)} · {delivery.itemsSummary}
        </AppText>
      )}
    </Card>
  );
}

/** Vertical status timeline for tracking. */
export function StatusTimeline({ status, delivery }: { status: DeliveryStatus; delivery: Delivery }) {
  const current = STATUS_ORDER.indexOf(status);
  const times: Partial<Record<DeliveryStatus, string | null>> = {
    confirmed: delivery.createdAt,
    assigned: delivery.assignedAt,
    picked_up: delivery.pickedUpAt,
    delivered: delivery.deliveredAt,
  };
  return (
    <View>
      {STATUS_ORDER.map((s, i) => {
        const done = i <= current;
        const active = i === current;
        const meta = STATUS_META[s];
        return (
          <View key={s} style={styles.tlRow}>
            <View style={{ alignItems: 'center', width: 22 }}>
              <View
                style={[
                  styles.tlDot,
                  done && { backgroundColor: colors.navy, borderColor: colors.navy },
                  active && { backgroundColor: colors.white, borderColor: colors.navy, borderWidth: 2 },
                ]}
              >
                {done && !active ? <Icon name="check" size={10} color="white" /> : null}
              </View>
              {i < STATUS_ORDER.length - 1 ? <View style={[styles.tlLine, i < current && { backgroundColor: colors.navy }]} /> : null}
            </View>
            <View style={{ flex: 1, paddingBottom: spacing.md, flexDirection: 'row', justifyContent: 'space-between' }}>
              <AppText variant={active ? 'bodyMedium' : 'body'} color={done ? 'text' : 'textTertiary'}>
                {meta.label}
              </AppText>
              {times[s] && done ? (
                <AppText variant="caption" color="textSecondary">
                  {formatTime(times[s])}
                </AppText>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  tags: { flexDirection: 'row', gap: 6, marginBottom: 4 },
  tlRow: { flexDirection: 'row', gap: spacing.sm },
  tlDot: { width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, borderColor: colors.silver, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.white },
  tlLine: { width: 1.5, flex: 1, backgroundColor: colors.border, marginVertical: 2, minHeight: 14 },
});
