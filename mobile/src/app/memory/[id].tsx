import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { CoordinatesLine, DigipinCard, DirectionsList } from '@/components/cards/AddressCards';
import { OrderCard } from '@/components/cards/OrderCards';
import { AppText } from '@/components/common/AppText';
import { Button } from '@/components/common/Button';
import { Icon } from '@/components/common/Icon';
import { FadeIn, Header, Screen, SectionHeader } from '@/components/common/Layout';
import { Card, DemoBadge, EmptyState, Notice, SourceBadge, Tag } from '@/components/common/Surfaces';
import { LiveMap } from '@/components/maps/LiveMap';
import { colors, radius, spacing } from '@/constants/theme';
import { getLanguage } from '@/constants/languages';
import { useData } from '@/contexts/DataContext';
import { addressKey } from '@/services/memory/addressKey';
import { formatDateTime } from '@/utils/format';

/** One learned doorstep: current directions, DIGIPIN and full correction history. */
export default function MemoryDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const data = useData();
  const m = data.getMemory(id);

  if (!m)
    return (
      <Screen>
        <Header title="Address memory" />
        <EmptyState icon="bookmark" title="Not found" action={<Button title="Back to memory" full={false} onPress={() => router.replace('/memory')} />} />
      </Screen>
    );

  const s = m.structured;
  const corrections = data.correctionsFor(m.id);
  const orders = data.orders.filter((o) => addressKey(o.addressText) === m.addressKey);

  return (
    <Screen>
      <Header overline="Address memory" title={m.addressText} subtitle={m.locality} />

      <FadeIn style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginBottom: spacing.md }}>
        <Tag label={`Version ${m.version}`} tone="success" icon="refresh-cw" />
        <SourceBadge source={s.source} />
        <Tag label={getLanguage(s.language).label} tone="neutral" icon="globe" />
        {m.isDemo ? <DemoBadge /> : null}
      </FadeIn>

      {m.coordinate ? (
        <FadeIn index={1}>
          <View style={styles.map}>
            <LiveMap style={StyleSheet.absoluteFill} initialCenter={m.coordinate} initialZoom={16} markers={[{ id: 'dest', coordinate: m.coordinate, kind: 'destination', title: m.addressText }]} fitTo={[m.coordinate]} />
          </View>
          <View style={{ marginTop: 6 }}>
            <CoordinatesLine coordinate={m.coordinate} />
          </View>
        </FadeIn>
      ) : null}

      {corrections.length ? (
        <FadeIn index={2} style={{ marginTop: spacing.md }}>
          <Notice tone="success" icon="refresh-cw" title="Improved by spoken corrections" body={`${corrections[0].agentName}: “${corrections[0].voiceTranscript}”`} />
        </FadeIn>
      ) : null}

      <FadeIn index={3}>
        <SectionHeader title="Original words" />
        <Card>
          <AppText variant="body" style={{ fontStyle: 'italic' }}>
            “{s.originalTranscript}”
          </AppText>
        </Card>
        <SectionHeader title="Landmark" />
        <Card style={{ gap: 6 }}>
          {s.landmarks.length ? (
            s.landmarks.map((l) => (
              <View key={l} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Icon name="star" size={15} color="champagne" />
                <AppText variant="bodyMedium">{l}</AppText>
              </View>
            ))
          ) : (
            <AppText variant="callout" color="textTertiary">
              No landmark
            </AppText>
          )}
        </Card>
        <SectionHeader title={corrections.length ? 'Directions (updated)' : 'Directions'} />
        <DirectionsList steps={s.directions} />
        <SectionHeader title="Visual clues & doorstep" />
        <Card style={{ gap: spacing.sm }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {s.visualClues.length ? s.visualClues.map((c) => <Tag key={c} label={c} tone="champagne" icon="eye" />) : <AppText variant="callout" color="textTertiary">No visual clues</AppText>}
          </View>
          <AppText variant="callout">Building: {s.buildingDescription ?? '—'} · Floor: {s.floor ?? '—'}</AppText>
          <AppText variant="callout">Gate: {s.gateDescription ?? '—'}</AppText>
        </Card>
      </FadeIn>

      <FadeIn index={4}>
        <SectionHeader title="Digital address" />
        <DigipinCard code={m.digipin} error={m.coordinate ? null : 'No coordinates for this address yet.'} accuracy={null} verified={false} />
      </FadeIn>

      <FadeIn index={5}>
        <SectionHeader title={`Correction history · ${corrections.length}`} />
        {corrections.length ? (
          <View style={{ gap: spacing.sm }}>
            {corrections.map((c) => (
              <Card key={c.id} style={{ gap: 6 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <AppText variant="bodyMedium">{c.agentName}</AppText>
                  <AppText variant="caption" color="textSecondary">
                    {formatDateTime(c.createdAt)}
                  </AppText>
                </View>
                <AppText variant="callout" style={{ fontStyle: 'italic' }}>
                  “{c.voiceTranscript}”
                </AppText>
                <AppText variant="caption" color="textSecondary">
                  {c.summary}
                </AppText>
                <SourceBadge source={c.source} />
              </Card>
            ))}
          </View>
        ) : (
          <AppText variant="callout" color="textSecondary">
            No corrections yet.
          </AppText>
        )}
      </FadeIn>

      {orders.length ? (
        <FadeIn index={6}>
          <SectionHeader title="Orders to this address" />
          <View style={{ gap: spacing.sm }}>
            {orders.map((o) => (
              <OrderCard key={o.id} order={o} hasMemory onPress={() => router.push(`/order/${o.id}`)} />
            ))}
          </View>
        </FadeIn>
      ) : null}
      <View style={{ height: spacing.md }} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  map: { height: 190, borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: colors.border },
});
