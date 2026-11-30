import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { Icon, type IconName } from '@/components/common/Icon';
import { PressableScale } from '@/components/common/PressableScale';
import { Card, DemoBadge, ProgressBar, SourceBadge, Tag, type Tone } from '@/components/common/Surfaces';
import { colors, radius, spacing } from '@/constants/theme';
import { getPlatform } from '@/constants/platforms';
import { STATUS_ORDER } from '@/contexts/DataContext';
import type { ActiveOrder, MatchCandidate, OrderStatus, PlatformId } from '@/types';
import { formatDistance, formatTime } from '@/utils/format';

export const STATUS_META: Record<OrderStatus, { label: string; short: string; tone: Tone; icon: IconName }> = {
  assigned: { label: 'Assigned', short: 'Assigned', tone: 'neutral', icon: 'user-check' },
  picked_up: { label: 'Picked up', short: 'Picked up', tone: 'info', icon: 'package' },
  en_route: { label: 'On the way', short: 'On the way', tone: 'info', icon: 'navigation' },
  arriving: { label: 'Arriving', short: 'Arriving', tone: 'champagne', icon: 'map-pin' },
  delivered: { label: 'Delivered', short: 'Delivered', tone: 'success', icon: 'check-circle' },
};

export function statusProgress(s: OrderStatus) {
  return STATUS_ORDER.indexOf(s) / (STATUS_ORDER.length - 1);
}

/** Platform monogram (official logos are trademarks and are not bundled). */
export function PlatformMark({ platform, size = 40 }: { platform: PlatformId; size?: number }) {
  const p = getPlatform(platform);
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.32, backgroundColor: colors.navy, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel={p.name}>
      <AppText style={{ color: colors.white, fontSize: p.monogram.length > 1 ? size * 0.3 : size * 0.42, lineHeight: size * 0.5 }} weight="semibold">
        {p.monogram}
      </AppText>
      <View style={{ position: 'absolute', right: size * 0.1, top: size * 0.1, width: size * 0.16, height: size * 0.16, borderRadius: size, backgroundColor: p.accent }} />
    </View>
  );
}

export function PlatformTag({ platform }: { platform: PlatformId }) {
  return <Tag label={getPlatform(platform).name} tone="navy" />;
}

export function OrderCard({ order, onPress, hasMemory }: { order: ActiveOrder; onPress?: () => void; hasMemory?: boolean }) {
  const meta = STATUS_META[order.status];
  return (
    <Card onPress={onPress} accessibilityLabel={`${order.orderCode}, ${order.customerRef}, ${meta.label}`}>
      <View style={styles.row}>
        <View style={{ flex: 1, gap: 4 }}>
          <View style={styles.tags}>
            <Tag label={meta.short} tone={meta.tone} icon={meta.icon} />
            <PlatformTag platform={order.platform} />
            {order.callDirections ? <Tag label="Call matched" tone="success" icon="phone" /> : null}
            {hasMemory ? <Tag label="Memory" tone="champagne" icon="bookmark" /> : null}
            {order.isDemo ? <DemoBadge /> : null}
          </View>
          <AppText variant="subtitle" numberOfLines={1}>
            {order.customerRef}
            <AppText variant="callout" color="textSecondary">
              {'  ·  '}
              {order.orderCode}
            </AppText>
          </AppText>
          <AppText variant="callout" color="textSecondary" numberOfLines={1}>
            {order.addressText}
          </AppText>
        </View>
        {onPress ? <Icon name="chevron-right" size={18} color="textTertiary" /> : null}
      </View>
      {order.status !== 'delivered' ? (
        <View style={{ marginTop: spacing.md, gap: 8 }}>
          <ProgressBar progress={statusProgress(order.status)} />
          <View style={styles.row}>
            <AppText variant="caption" color="textSecondary" numberOfLines={1} style={{ flex: 1 }}>
              {order.itemsSummary}
            </AppText>
            <AppText variant="caption" color="textSecondary">
              {order.remainingMeters != null ? `${formatDistance(order.remainingMeters)} away` : order.locality}
            </AppText>
          </View>
        </View>
      ) : (
        <AppText variant="caption" color="textSecondary" style={{ marginTop: spacing.xs }}>
          Delivered at {formatTime(order.deliveredAt)} · {order.itemsSummary}
        </AppText>
      )}
    </Card>
  );
}

const SIGNAL_ICON: Record<string, IconName> = {
  landmark: 'star',
  visual: 'eye',
  direction: 'corner-up-left',
  locality: 'map',
  building: 'home',
  street: 'git-commit',
  proximity: 'navigation',
};

/** Ranked customer candidate with score, matching clues and explanation. */
export function MatchCard({
  rank,
  candidate,
  order,
  selected,
  onSelect,
}: {
  rank: number;
  candidate: MatchCandidate;
  order: ActiveOrder;
  selected: boolean;
  onSelect: () => void;
}) {
  const pct = Math.round(candidate.score * 100);
  const tone = pct >= 70 ? 'success' : pct >= 40 ? 'champagne' : 'navy';
  return (
    <PressableScale
      onPress={onSelect}
      scaleTo={0.99}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={`Candidate ${rank}: ${order.customerRef}, ${order.orderCode}, match ${pct} percent`}
      style={[styles.match, selected && { borderColor: colors.navy, borderWidth: 1.5 }]}
    >
      <View style={styles.row}>
        <View style={[styles.rank, selected && { backgroundColor: colors.navy }]}>
          <AppText variant="caption" color={selected ? 'white' : 'navy'} weight="semibold">
            {rank}
          </AppText>
        </View>
        <View style={{ flex: 1 }}>
          <AppText variant="subtitle" numberOfLines={1}>
            {order.customerRef}
          </AppText>
          <AppText variant="caption" color="textSecondary" numberOfLines={1}>
            {order.orderCode} · {order.locality}
            {candidate.distanceMeters != null ? ` · ${formatDistance(candidate.distanceMeters)}` : ''}
          </AppText>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <AppText variant="headline" color={pct >= 70 ? 'success' : 'navy'}>
            {pct}%
          </AppText>
          <AppText variant="caption" color="textTertiary">
            match
          </AppText>
        </View>
      </View>
      <ProgressBar progress={candidate.score} tone={tone} height={4} />
      <AppText variant="callout" color="textSecondary">
        {order.addressText}
      </AppText>
      {candidate.clues.length ? (
        <View style={{ gap: 6 }}>
          {candidate.clues.map((c, i) => (
            <View key={`${c.signal}-${i}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Icon name={c.supports ? SIGNAL_ICON[c.signal] ?? 'check' : 'x-circle'} size={14} color={c.supports ? 'success' : 'error'} />
              <AppText variant="callout" style={{ flex: 1 }} color={c.supports ? 'text' : 'textSecondary'}>
                {c.text}
              </AppText>
            </View>
          ))}
        </View>
      ) : null}
      <View style={[styles.row, { justifyContent: 'flex-start', flexWrap: 'wrap', gap: 6 }]}>
        <SourceBadge source={candidate.source} />
        {candidate.usedMemory ? <Tag label="Used address memory" tone="champagne" icon="bookmark" /> : null}
      </View>
      <AppText variant="caption" color="textSecondary">
        {candidate.explanation}
      </AppText>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  tags: { flexDirection: 'row', gap: 6, marginBottom: 4, flexWrap: 'wrap' },
  match: { gap: spacing.sm, padding: spacing.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white },
  rank: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.softBlue, alignItems: 'center', justifyContent: 'center' },
});
