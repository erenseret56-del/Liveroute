import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { CoordinatesLine, DigipinCard, DirectionsList } from '@/components/cards/AddressCards';
import { AppText } from '@/components/common/AppText';
import { Button } from '@/components/common/Button';
import { Icon } from '@/components/common/Icon';
import { FadeIn, Header, Screen, SectionHeader } from '@/components/common/Layout';
import { Card, DemoBadge, EmptyState, Notice, SourceBadge, Tag } from '@/components/common/Surfaces';
import { LiveMap } from '@/components/maps/LiveMap';
import { colors, radius, spacing } from '@/constants/theme';
import { getLanguage } from '@/constants/languages';
import { useApp } from '@/contexts/AppContext';
import { useData } from '@/contexts/DataContext';
import { draftFromAddress, useDraft } from '@/contexts/DraftContext';
import { useToast } from '@/contexts/ToastContext';
import { formatDateTime } from '@/utils/format';

export default function AddressDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const data = useData();
  const app = useApp();
  const { reset } = useDraft();
  const toast = useToast();
  const a = data.getAddress(id);

  if (!a)
    return (
      <Screen>
        <Header title="Address" />
        <EmptyState icon="map-pin" title="Address not found" body="It may have been deleted." action={<Button title="Back to addresses" full={false} onPress={() => router.replace('/customer/addresses')} />} />
      </Screen>
    );

  const s = a.structured;
  const corrections = data.correctionsFor(a.id);

  return (
    <Screen
      footer={
        <View style={{ flexDirection: 'row', gap: spacing.xs }}>
          <Button
            title="Edit"
            icon="edit-2"
            variant="secondary"
            style={{ flex: 1 }}
            onPress={() => {
              reset(draftFromAddress(a));
              router.push('/customer/understanding');
            }}
          />
          <Button
            title="Order here"
            icon="shopping-bag"
            style={{ flex: 1.4 }}
            onPress={() => {
              const d = data.createDelivery(a.id, app.customerLanguage, app.customerProfile.name, app.customerProfile.phone);
              toast(`Demo order ${d.orderId} placed`, 'success');
              router.push(`/customer/track/${d.id}`);
            }}
          />
        </View>
      }
    >
      <Header
        overline={a.kind === 'home' ? 'Home' : a.kind === 'work' ? 'Work' : 'Saved place'}
        title={a.label}
        subtitle={a.areaLine}
        right={
          <Button
            title={a.isDefault ? 'Default' : 'Set default'}
            size="sm"
            variant="secondary"
            full={false}
            disabled={a.isDefault}
            onPress={() => {
              data.setDefaultAddress(a.id);
              toast('Default address updated', 'success');
            }}
          />
        }
      />

      <FadeIn style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginBottom: spacing.md }}>
        <SourceBadge source={s.source} />
        <Tag label={getLanguage(s.language).label} tone="neutral" icon="globe" />
        {a.isDemo ? <DemoBadge /> : null}
        {a.version > 1 ? <Tag label={`Version ${a.version} · learned from agents`} tone="success" icon="refresh-cw" /> : null}
      </FadeIn>

      {a.coordinate ? (
        <FadeIn index={1}>
          <View style={styles.map}>
            <LiveMap style={StyleSheet.absoluteFill} initialCenter={a.coordinate} initialZoom={16} markers={[{ id: 'dest', coordinate: a.coordinate, kind: 'destination', title: a.label }]} fitTo={[a.coordinate]} />
          </View>
          <View style={{ marginTop: 6 }}>
            <CoordinatesLine address={a} />
          </View>
        </FadeIn>
      ) : (
        <Notice tone="warning" title="Location not confirmed" body="Edit the address and confirm your doorstep on the map." />
      )}

      {corrections.length ? (
        <FadeIn index={2} style={{ marginTop: spacing.md }}>
          <Notice tone="success" icon="refresh-cw" title="Directions improved by delivery agents" body={`${corrections[0].agentName}: “${corrections[0].voiceTranscript}”`} />
        </FadeIn>
      ) : null}

      <FadeIn index={3}>
        <SectionHeader title="Your words" />
        <Card>
          <AppText variant="body" style={{ fontStyle: 'italic' }}>
            “{s.originalTranscript}”
          </AppText>
        </Card>
        <SectionHeader title="Landmark" />
        <Card style={{ gap: 6 }}>
          {s.landmarks.length ? (
            s.landmarks.map((l) => {
              const m = a.landmarkMatches.find((x) => x.landmark === l);
              return (
                <View key={l} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Icon name="star" size={15} color="champagne" />
                  <AppText variant="bodyMedium" style={{ flex: 1 }}>
                    {l}
                  </AppText>
                  {m ? (
                    <Tag
                      label={{ matched: 'On map', confirmed: 'Confirmed', ambiguous: 'Unconfirmed', unresolved: 'Not on map', demo: 'Demo' }[m.status]}
                      tone={m.status === 'matched' || m.status === 'confirmed' ? 'success' : 'warning'}
                    />
                  ) : null}
                </View>
              );
            })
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
          <AppText variant="callout">House: {s.houseNumber ?? '—'} · Floor: {s.floor ?? '—'}</AppText>
          <AppText variant="callout">Gate: {s.gateDescription ?? '—'}</AppText>
          {s.additionalInstructions ? <AppText variant="callout">Notes: {s.additionalInstructions}</AppText> : null}
        </Card>
      </FadeIn>

      <FadeIn index={4}>
        <SectionHeader title="Digital address" />
        <DigipinCard code={a.digipin} error={a.coordinate ? null : 'Confirm the location to generate a DIGIPIN.'} accuracy={a.gpsAccuracyMeters} verified={a.locationVerified} />
      </FadeIn>

      {corrections.length ? (
        <FadeIn index={5}>
          <SectionHeader title="Agent corrections" />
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
        </FadeIn>
      ) : null}
      <View style={{ height: spacing.md }} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  map: { height: 190, borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: colors.border },
});
