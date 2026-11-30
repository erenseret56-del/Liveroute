import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';

import { CoordinatesLine, DirectionsList, MemorySummaryCard } from '@/components/cards/AddressCards';
import { PlatformMark, STATUS_META } from '@/components/cards/OrderCards';
import { AppText } from '@/components/common/AppText';
import { BottomSheet } from '@/components/common/BottomSheet';
import { Button, IconButton } from '@/components/common/Button';
import { Icon } from '@/components/common/Icon';
import { FadeIn, Header, Screen, SectionHeader } from '@/components/common/Layout';
import { Card, DemoBadge, EmptyState, Notice, SourceBadge, Tag } from '@/components/common/Surfaces';
import { spacing } from '@/constants/theme';
import { getLanguage } from '@/constants/languages';
import { getPlatform } from '@/constants/platforms';
import { useApp } from '@/contexts/AppContext';
import { STATUS_ORDER, useData } from '@/contexts/DataContext';
import { useToast } from '@/contexts/ToastContext';
import { tryEncodeDigipin } from '@/services/digipin/digipin';
import { directionsForOrder, ORIGIN_LABEL } from '@/services/memory/memory';
import { speak } from '@/services/speech/tts';
import { formatTime } from '@/utils/format';

export default function OrderDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const app = useApp();
  const data = useData();
  const toast = useToast();
  const [callSheet, setCallSheet] = useState(false);
  const o = data.getOrder(id);

  if (!o)
    return (
      <Screen>
        <Header title="Order" />
        <EmptyState icon="package" title="Order not found" action={<Button title="Back to orders" full={false} onPress={() => router.replace('/orders')} />} />
      </Screen>
    );

  const memory = data.memoryFor(o);
  const { structured: s, origin } = directionsForOrder(o, memory);
  const meta = STATUS_META[o.status];
  const platform = getPlatform(o.platform);
  const pickedUp = STATUS_ORDER.indexOf(o.status) >= STATUS_ORDER.indexOf('picked_up');
  const delivered = o.status === 'delivered';
  const digipin = tryEncodeDigipin(o.coordinate);
  const corrections = memory ? data.correctionsFor(memory.id) : [];

  return (
    <Screen
      footer={
        delivered ? (
          <Button title="Record a voice correction" icon="mic" onPress={() => router.push(`/correction/${o.id}`)} />
        ) : (
          <View style={{ flexDirection: 'row', gap: spacing.xs }}>
            {!pickedUp ? (
              <Button
                title="Mark as picked up"
                icon="package"
                variant="secondary"
                style={{ flex: 1 }}
                onPress={() => {
                  data.setOrderStatus(o.id, 'picked_up');
                  toast('Marked as picked up', 'success');
                }}
              />
            ) : null}
            <Button title="Start navigation" icon="navigation" style={{ flex: 1 }} onPress={() => router.push(`/navigate/${o.id}`)} />
          </View>
        )
      }
    >
      <Header overline={`${platform.name} · ${o.orderCode}`} title={o.customerRef} subtitle={o.addressText} right={o.isDemo ? <DemoBadge /> : undefined} />

      <FadeIn style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        <Tag label={meta.label} tone={meta.tone} icon={meta.icon} />
        <Tag label={`Speaks ${getLanguage(o.customerLanguage).label}`} tone="info" icon="globe" />
        <Tag label={o.itemsSummary} tone="neutral" icon="shopping-bag" />
        {o.callDirections ? <Tag label="Call matched" tone="success" icon="phone" /> : null}
      </FadeIn>

      <FadeIn index={1}>
        <SectionHeader title="Customer" />
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <PlatformMark platform={o.platform} />
          <View style={{ flex: 1 }}>
            <AppText variant="subtitle">{o.customerRef}</AppText>
            <AppText variant="caption" color="textSecondary">
              Placed {formatTime(o.placedAt)} · contact via {platform.name}
            </AppText>
          </View>
          <IconButton icon="message-circle" label="Translation console" onPress={() => router.push({ pathname: '/translate', params: { orderId: o.id } })} />
          <IconButton icon="phone" label="Call customer" variant="primary" onPress={() => setCallSheet(true)} />
        </Card>
      </FadeIn>

      <FadeIn index={2}>
        <SectionHeader title="Doorstep directions" />
        <View style={{ flexDirection: 'row', gap: 6, marginBottom: spacing.sm, flexWrap: 'wrap' }}>
          <Tag label={ORIGIN_LABEL[origin]} tone={origin === 'platform' ? 'neutral' : 'success'} icon={origin === 'call' ? 'phone' : origin === 'memory' ? 'bookmark' : 'file-text'} />
          <SourceBadge source={s.source} />
        </View>
        {origin !== 'platform' ? (
          <Card style={{ gap: spacing.sm, marginBottom: spacing.sm }}>
            <AppText variant="overline" color="textSecondary">
              {origin === 'call' ? 'Customer said' : 'Learned directions'} · {getLanguage(s.language).label}
            </AppText>
            <AppText variant="subtitle" style={{ fontStyle: 'italic' }}>
              “{s.originalTranscript}”
            </AppText>
            <Button title="Play" icon="volume-2" size="sm" variant="secondary" full={false} onPress={() => speak(s.originalTranscript, { language: s.language as never, rate: app.agentPrefs.speechRate })} />
          </Card>
        ) : null}
        <DirectionsList steps={s.directions} />
        {s.visualClues.length || s.gateDescription || s.buildingDescription ? (
          <Card style={{ gap: spacing.sm, marginTop: spacing.sm }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {s.visualClues.map((c) => (
                <Tag key={c} label={c} tone="champagne" icon="eye" />
              ))}
            </View>
            <AppText variant="callout">
              Building: {s.buildingDescription ?? '—'} · Gate: {s.gateDescription ?? '—'} · Floor: {s.floor ?? '—'}
            </AppText>
          </Card>
        ) : null}
        {origin === 'platform' ? (
          <Notice tone="info" icon="phone-call" title="Customer calling with directions?" body="Capture the call to get precise doorstep steps." action={<Button title="Open call assistant" size="sm" variant="secondary" full={false} onPress={() => router.push('/find')} />} style={{ marginTop: spacing.sm }} />
        ) : null}
      </FadeIn>

      <FadeIn index={3}>
        <SectionHeader title={`On ${platform.name}`} />
        <Card style={{ gap: 6 }}>
          {o.landmarks.length ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Icon name="star" size={15} color="champagne" />
              <AppText variant="bodyMedium">{o.landmarks.join(', ')}</AppText>
            </View>
          ) : null}
          <AppText variant="callout">Instructions: {o.instructions || '—'}</AppText>
          <AppText variant="callout" color="textSecondary">
            {o.addressText}
          </AppText>
          <CoordinatesLine coordinate={o.coordinate} />
          {digipin.code ? (
            <AppText variant="caption" color="textSecondary">
              DIGIPIN {digipin.code}
            </AppText>
          ) : null}
        </Card>
      </FadeIn>

      {memory ? (
        <FadeIn index={4}>
          <SectionHeader title="Address memory" />
          <MemorySummaryCard memory={memory} corrections={corrections.length} onPress={() => router.push(`/memory/${memory.id}`)} />
        </FadeIn>
      ) : null}
      <View style={{ height: spacing.md }} />

      <BottomSheet
        visible={callSheet}
        onClose={() => setCallSheet(false)}
        title={`Call through ${platform.name}`}
        subtitle={`Customer numbers are masked by ${platform.name}. Call from the ${platform.name} partner app, put the call on speaker, then capture the directions here.`}
        footer={
          <View style={{ gap: spacing.xs }}>
            <Button
              title="Open call assistant"
              icon="phone-call"
              onPress={() => {
                setCallSheet(false);
                router.push('/find');
              }}
            />
            <Button title="Close" variant="secondary" onPress={() => setCallSheet(false)} />
          </View>
        }
      >
        <View />
      </BottomSheet>
    </Screen>
  );
}
