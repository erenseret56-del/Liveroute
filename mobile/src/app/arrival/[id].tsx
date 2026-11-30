import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { DirectionsList } from '@/components/cards/AddressCards';
import { AppText } from '@/components/common/AppText';
import { Button, IconButton } from '@/components/common/Button';
import { Icon } from '@/components/common/Icon';
import { FadeIn, Header, Screen, SectionHeader } from '@/components/common/Layout';
import { Card, EmptyState, Notice, Tag } from '@/components/common/Surfaces';
import { LiveMap } from '@/components/maps/LiveMap';
import type { MapMarker } from '@/components/maps/mapTypes';
import { colors, radius, spacing } from '@/constants/theme';
import { useApp } from '@/contexts/AppContext';
import { useData } from '@/contexts/DataContext';
import { directionsForOrder } from '@/services/memory/memory';
import { haversine } from '@/services/maps/geo';
import { speak } from '@/services/speech/tts';
import { formatDistance } from '@/utils/format';

/** Final approach: landmark, gate clue, last directions and confirmation. */
export default function Arrival() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const app = useApp();
  const data = useData();
  const d = data.getOrder(id);
  const s = d ? directionsForOrder(d, data.memoryFor(d)).structured : undefined;

  const clue = s?.gateDescription ?? s?.visualClues[0] ?? null;
  const finalLine = (() => {
    if (!s) return '';
    const last = [...s.directions].reverse().find((x) => x.maneuver && x.maneuver !== 'arrive' && x.maneuver !== 'other');
    const parts = [last ? last.instruction : null, clue ? `The ${clue.toLowerCase()} marks the door.` : null].filter(Boolean);
    return parts.length ? parts.join('. ').replace('..', '.') : 'Follow the customer’s directions to the door.';
  })();

  useEffect(() => {
    if (!s || !app.agentPrefs.readCluesAloud || !app.agentPrefs.voiceGuidance) return;
    const hi = app.agentLanguage === 'hi';
    speak(hi ? `आप लगभग पहुँच गए हैं। ${finalLine}` : `You're almost there. ${finalLine}`, { language: hi ? 'hi' : 'en', rate: app.agentPrefs.speechRate });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (!d || !s)
    return (
      <Screen>
        <Header title="Arrival" />
        <EmptyState icon="map-pin" title="Order not found" />
      </Screen>
    );

  const distanceToDoor = d.agentPosition && d.coordinate ? haversine(d.agentPosition, d.coordinate) : null;
  const markers: MapMarker[] = [
    ...(d.coordinate ? [{ id: 'dest', coordinate: d.coordinate, kind: 'destination' as const, title: d.customerRef }] : []),
    ...(d.agentPosition ? [{ id: 'agent', coordinate: d.agentPosition, kind: 'agent' as const, title: 'You' }] : []),
  ];

  return (
    <Screen
      footer={
        <View style={{ gap: spacing.xs }}>
          <Button
            title="Confirm delivery"
            icon="check-circle"
            onPress={() => {
              data.setOrderStatus(d.id, 'delivered');
              data.updateOrder(d.id, { agentPosition: d.coordinate ?? d.agentPosition });
              router.replace(`/complete/${d.id}`);
            }}
          />
          <Button title="Back to navigation" variant="ghost" icon="navigation" onPress={() => (router.canGoBack() ? router.back() : router.replace(`/navigate/${d.id}`))} />
        </View>
      }
    >
      <Header overline="Arrival mode" title="You’re almost there." subtitle={`${d.customerRef} · ${d.addressText}`} />

      <FadeIn>
        <View style={styles.clue}>
          <Icon name="eye" size={22} color="warning" />
          <View style={{ flex: 1 }}>
            <AppText variant="overline" color="warning">
              Look for
            </AppText>
            <AppText variant="title" style={{ fontSize: 24 }}>
              {clue ?? 'No visual clue given'}
            </AppText>
          </View>
          <IconButton icon="volume-2" label="Read aloud" variant="primary" onPress={() => speak(finalLine, { language: 'en', rate: app.agentPrefs.speechRate })} />
        </View>
      </FadeIn>

      <FadeIn index={1}>
        <Card tone="navy" style={{ marginTop: spacing.md, gap: 6 }}>
          <AppText variant="overline" color="champagne">
            Final directions
          </AppText>
          <AppText variant="headline" color="white">
            {finalLine}
          </AppText>
        </Card>
      </FadeIn>

      <FadeIn index={2}>
        <SectionHeader title="Destination landmark" />
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <Icon name="star" size={18} color="champagne" />
          <AppText variant="subtitle" style={{ flex: 1 }}>
            {s.landmarks[0] ?? 'No landmark given'}
          </AppText>
          {s.floor ? <Tag label={s.floor} tone="neutral" icon="layers" /> : null}
        </Card>
      </FadeIn>

      <FadeIn index={3}>
        <SectionHeader title="Drop location" />
        <Notice
          tone="neutral"
          icon="map-pin"
          title={distanceToDoor != null ? `About ${formatDistance(distanceToDoor)} to the drop pin` : 'Drop pin from the platform'}
          body="The customer stays in their delivery app, so LiveRoute uses the platform’s drop pin plus the spoken doorstep clues."
        />
        {d.coordinate ? (
          <View style={styles.map}>
            <LiveMap style={StyleSheet.absoluteFill} initialCenter={d.coordinate} initialZoom={17} markers={markers} arrivalZone={{ center: d.coordinate, radius: 200 }} />
          </View>
        ) : null}
      </FadeIn>

      <FadeIn index={4}>
        <SectionHeader title="All doorstep directions" />
        <DirectionsList steps={s.directions} activeIndex={Math.max(0, s.directions.length - 1)} dense />
        <View style={{ flexDirection: 'row', gap: spacing.xs, marginTop: spacing.md }}>
          <Button title="Call assistant" icon="phone-call" variant="secondary" style={{ flex: 1 }} onPress={() => router.push('/find')} />
          <Button title="Translate" icon="message-circle" variant="secondary" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/translate', params: { orderId: d.id } })} />
        </View>
      </FadeIn>
      <View style={{ height: spacing.md }} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  clue: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg, borderRadius: radius.xl, backgroundColor: colors.champagneSoft, borderWidth: 1.5, borderColor: colors.champagne },
  map: { height: 200, borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: colors.border, marginTop: spacing.sm },
});
