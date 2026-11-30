import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Linking, View } from 'react-native';

import { CoordinatesLine, DirectionsList } from '@/components/cards/AddressCards';
import { STATUS_META } from '@/components/cards/DeliveryCards';
import { AppText } from '@/components/common/AppText';
import { Button, IconButton } from '@/components/common/Button';
import { Icon } from '@/components/common/Icon';
import { FadeIn, Header, Screen, SectionHeader } from '@/components/common/Layout';
import { Avatar, Card, DemoBadge, EmptyState, Notice, SourceBadge, Tag } from '@/components/common/Surfaces';
import { spacing } from '@/constants/theme';
import { getLanguage } from '@/constants/languages';
import { useApp } from '@/contexts/AppContext';
import { STATUS_ORDER, useData } from '@/contexts/DataContext';
import { useToast } from '@/contexts/ToastContext';
import { describeError } from '@/services/api/client';
import { speak } from '@/services/speech/tts';
import { translateText } from '@/services/translation/translate';
import type { TranslationResult } from '@/types';

export default function AgentDeliveryDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const app = useApp();
  const data = useData();
  const toast = useToast();
  const d = data.getDelivery(id);
  const a = d ? data.getAddress(d.addressId) : undefined;
  const [tr, setTr] = useState<TranslationResult | null>(null);
  const [trErr, setTrErr] = useState<string | null>(null);
  const [trBusy, setTrBusy] = useState(false);

  if (!d || !a)
    return (
      <Screen>
        <Header title="Delivery" />
        <EmptyState icon="package" title="Delivery not found" action={<Button title="Back to dashboard" full={false} onPress={() => router.replace('/agent/dashboard')} />} />
      </Screen>
    );

  const s = a.structured;
  const meta = STATUS_META[d.status];
  const pickedUp = STATUS_ORDER.indexOf(d.status) >= STATUS_ORDER.indexOf('picked_up');
  const corrections = data.correctionsFor(a.id);
  const customerLang = getLanguage(s.language);

  const translateOriginal = async () => {
    setTrBusy(true);
    setTrErr(null);
    try {
      setTr(await translateText(s.originalTranscript, s.language as never, app.agentLanguage, app.services.translation));
    } catch (e) {
      setTrErr(describeError(e));
    } finally {
      setTrBusy(false);
    }
  };

  return (
    <Screen
      footer={
        <View style={{ flexDirection: 'row', gap: spacing.xs }}>
          {!pickedUp ? (
            <Button
              title="Mark as picked up"
              icon="package"
              variant="secondary"
              style={{ flex: 1 }}
              onPress={() => {
                data.setDeliveryStatus(d.id, 'picked_up');
                toast('Marked as picked up', 'success');
              }}
            />
          ) : null}
          <Button title={d.status === 'delivered' ? 'Delivered' : 'Start navigation'} icon="navigation" disabled={d.status === 'delivered'} style={{ flex: 1 }} onPress={() => router.push(`/agent/navigate/${d.id}`)} />
        </View>
      }
    >
      <Header overline={`Order ${d.orderId}`} title={d.customerName} subtitle={a.areaLine} right={d.isDemo ? <DemoBadge /> : undefined} />

      <FadeIn style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        <Tag label={meta.label} tone={meta.tone} icon={meta.icon} />
        <Tag label={`Speaks ${customerLang.label}`} tone="info" icon="globe" />
        <Tag label={d.itemsSummary} tone="neutral" icon="shopping-bag" />
      </FadeIn>

      {corrections.length ? (
        <FadeIn index={1} style={{ marginTop: spacing.md }}>
          <Notice tone="success" icon="refresh-cw" title={`Directions updated by agents (v${a.version})`} body={`Latest: ${corrections[0].summary}`} />
        </FadeIn>
      ) : null}

      <FadeIn index={1}>
        <SectionHeader title="Customer" />
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <Avatar name={d.customerName} tone="soft" />
          <View style={{ flex: 1 }}>
            <AppText variant="subtitle">{d.customerName}</AppText>
            <AppText variant="caption" color="textSecondary">
              {customerLang.label} · {d.customerPhone}
            </AppText>
          </View>
          <IconButton icon="message-circle" label="Translated chat" onPress={() => router.push({ pathname: '/translate', params: { deliveryId: d.id, as: 'agent' } })} />
          <IconButton icon="phone" label="Call customer" variant="primary" onPress={() => Linking.openURL(`tel:${d.customerPhone.replace(/\s/g, '')}`)} />
        </Card>
      </FadeIn>

      <FadeIn index={2}>
        <SectionHeader title="Customer’s spoken directions" />
        <Card style={{ gap: spacing.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <AppText variant="overline" color="textSecondary">
              Original · {customerLang.label}
            </AppText>
            <SourceBadge source={s.source} />
          </View>
          <AppText variant="subtitle" style={{ fontStyle: 'italic' }}>
            “{s.originalTranscript}”
          </AppText>
          <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' }}>
            <Button title="Play" icon="volume-2" size="sm" variant="secondary" full={false} onPress={() => speak(s.originalTranscript, { language: s.language as never, rate: app.agentPrefs.speechRate })} />
            <Button title={`Translate to ${getLanguage(app.agentLanguage).label}`} icon="globe" size="sm" variant="secondary" full={false} loading={trBusy} onPress={translateOriginal} />
          </View>
          {tr ? (
            <View style={{ gap: 4, paddingTop: spacing.xs }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <AppText variant="overline" color="blue">
                  Translated · {getLanguage(app.agentLanguage).label}
                </AppText>
                <SourceBadge source={tr.source} />
              </View>
              <AppText variant="bodyMedium">{tr.text}</AppText>
            </View>
          ) : null}
          {trErr ? <Notice tone="warning" title="Translation unavailable" body={trErr} /> : null}
        </Card>
      </FadeIn>

      <FadeIn index={3}>
        <SectionHeader title="AI-generated instructions" />
        <DirectionsList steps={s.directions} />
      </FadeIn>

      <FadeIn index={4}>
        <SectionHeader title="Landmark & visual clues" />
        <Card style={{ gap: spacing.sm }}>
          {s.landmarks.length ? (
            s.landmarks.map((l) => {
              const m = a.landmarkMatches.find((x) => x.landmark === l);
              return (
                <View key={l} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Icon name="star" size={15} color="champagne" />
                  <View style={{ flex: 1 }}>
                    <AppText variant="bodyMedium">{l}</AppText>
                    {m?.place ? (
                      <AppText variant="caption" color="textSecondary">
                        On map: {m.place.name}
                      </AppText>
                    ) : (
                      <AppText variant="caption" color="textSecondary">
                        {m?.status === 'demo' ? 'Demo data — not map-matched' : 'Not matched on map — follow the customer’s words'}
                      </AppText>
                    )}
                  </View>
                </View>
              );
            })
          ) : (
            <AppText variant="callout" color="textTertiary">
              No landmark given
            </AppText>
          )}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {s.visualClues.map((c) => (
              <Tag key={c} label={c} tone="champagne" icon="eye" />
            ))}
          </View>
          <AppText variant="callout">
            Gate: {s.gateDescription ?? '—'} · Floor: {s.floor ?? '—'} · House: {s.houseNumber ?? '—'}
          </AppText>
          {s.additionalInstructions ? <AppText variant="callout">Notes: {s.additionalInstructions}</AppText> : null}
        </Card>
      </FadeIn>

      <FadeIn index={5}>
        <SectionHeader title="Destination" />
        <Card style={{ gap: 4 }}>
          <AppText variant="bodyMedium">{a.areaLine}</AppText>
          <CoordinatesLine address={a} />
          {a.digipin ? (
            <AppText variant="caption" color="textSecondary">
              DIGIPIN {a.digipin}
            </AppText>
          ) : null}
        </Card>
      </FadeIn>
      <View style={{ height: spacing.md }} />
    </Screen>
  );
}
