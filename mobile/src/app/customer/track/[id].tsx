import * as Location from 'expo-location';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { DirectionsList } from '@/components/cards/AddressCards';
import { STATUS_META, StatusTimeline, statusProgress } from '@/components/cards/DeliveryCards';
import { AppText } from '@/components/common/AppText';
import { Button, IconButton } from '@/components/common/Button';
import { Toggle } from '@/components/common/Inputs';
import { FadeIn, Header, Screen, SectionHeader } from '@/components/common/Layout';
import { Avatar, Card, DemoBadge, EmptyState, Notice, ProgressBar, Tag } from '@/components/common/Surfaces';
import { LiveMap } from '@/components/maps/LiveMap';
import type { MapMarker } from '@/components/maps/mapTypes';
import { colors, radius, spacing } from '@/constants/theme';
import { STATUS_ORDER, useData } from '@/contexts/DataContext';
import { useToast } from '@/contexts/ToastContext';
import { useRoute } from '@/hooks/useRoute';
import { formatDistance } from '@/utils/format';

export default function Track() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const data = useData();
  const toast = useToast();
  const d = data.getDelivery(id);
  const address = d ? data.getAddress(d.addressId) : undefined;
  const [sharingBusy, setSharingBusy] = useState(false);
  const notified = useRef(false);
  const route = useRoute(d?.pickup.coordinate ?? null, address?.coordinate ?? null);

  useEffect(() => {
    if (d?.status === 'near' && !notified.current) {
      notified.current = true;
      toast('Your delivery is about 2 minutes away', 'info');
    }
  }, [d?.status, toast]);

  const markers = useMemo<MapMarker[]>(() => {
    if (!d) return [];
    const m: MapMarker[] = [{ id: 'pickup', coordinate: d.pickup.coordinate, kind: 'pickup', title: d.pickup.name }];
    if (address?.coordinate) m.push({ id: 'dest', coordinate: address.coordinate, kind: 'destination', title: address.label });
    if (d.agentPosition && d.status !== 'delivered') m.push({ id: 'agent', coordinate: d.agentPosition, kind: 'agent', title: d.agentName });
    if (d.customerSharingLocation && d.customerLocation) m.push({ id: 'me', coordinate: d.customerLocation, kind: 'customer', title: 'You' });
    return m;
  }, [d, address]);

  if (!d)
    return (
      <Screen>
        <Header title="Tracking" />
        <EmptyState icon="package" title="Delivery not found" action={<Button title="Back" full={false} onPress={() => router.back()} />} />
      </Screen>
    );

  const meta = STATUS_META[d.status];
  const idx = STATUS_ORDER.indexOf(d.status);

  const toggleSharing = async (on: boolean) => {
    if (!on) {
      data.updateDelivery(d.id, { customerSharingLocation: false, customerLocation: null });
      toast('Stopped sharing your location', 'info');
      return;
    }
    setSharingBusy(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) {
        toast('Location permission denied', 'warning');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      data.updateDelivery(d.id, { customerSharingLocation: true, customerLocation: { latitude: pos.coords.latitude, longitude: pos.coords.longitude } });
      toast('Sharing your live location with the agent', 'success');
    } catch {
      toast('Could not get your location', 'error');
    } finally {
      setSharingBusy(false);
    }
  };

  return (
    <Screen>
      <Header overline={`Order ${d.orderId}`} title={meta.label} subtitle={meta.customer} right={d.isDemo ? <DemoBadge /> : undefined} />

      {d.status === 'near' ? (
        <FadeIn style={{ marginBottom: spacing.md }}>
          <Notice tone="success" icon="bell" title="Your delivery is 2 min away" body={`${d.agentName} is within ${formatDistance(d.remainingMeters ?? 200)} of your door.`} />
        </FadeIn>
      ) : null}

      <FadeIn>
        <View style={styles.map}>
          {address?.coordinate ? (
            <LiveMap style={StyleSheet.absoluteFill} initialCenter={address.coordinate} markers={markers} route={route.route?.coordinates ?? null} />
          ) : (
            <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
              <AppText variant="callout" color="textSecondary">
                Address location not confirmed
              </AppText>
            </View>
          )}
        </View>
        {route.error ? (
          <AppText variant="caption" color="textSecondary" style={{ marginTop: 6 }}>
            Route unavailable: {route.error}
          </AppText>
        ) : null}
      </FadeIn>

      <FadeIn index={1} style={{ marginTop: spacing.md }}>
        <Card style={{ gap: spacing.sm }}>
          <View style={styles.between}>
            <Tag label={meta.short} tone={meta.tone} icon={meta.icon} />
            <AppText variant="caption" color="textSecondary">
              Step {idx + 1} of {STATUS_ORDER.length}
            </AppText>
          </View>
          <View style={styles.between}>
            <View>
              <AppText variant="caption" color="textSecondary">
                Estimated arrival
              </AppText>
              <AppText variant="headline">
                {d.status === 'delivered' ? 'Delivered' : d.etaMinutes != null ? `${Math.max(1, d.etaMinutes)} min` : 'Available once the ride starts'}
              </AppText>
            </View>
            {d.remainingMeters != null && d.status !== 'delivered' ? (
              <AppText variant="subtitle" color="blue">
                {formatDistance(d.remainingMeters)}
              </AppText>
            ) : null}
          </View>
          <ProgressBar progress={statusProgress(d.status)} />
        </Card>
      </FadeIn>

      <FadeIn index={2}>
        <SectionHeader title="Delivery partner" />
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <Avatar name={d.agentName} />
          <View style={{ flex: 1 }}>
            <AppText variant="subtitle">{d.agentName}</AppText>
            <AppText variant="caption" color="textSecondary">
              Prefers Hindi · LiveRoute partner
            </AppText>
          </View>
          <IconButton icon="message-circle" label="Translated chat with agent" onPress={() => router.push({ pathname: '/translate', params: { deliveryId: d.id, as: 'customer' } })} />
          <IconButton icon="phone" label="Call agent" variant="primary" onPress={() => Linking.openURL(`tel:${d.agentPhone.replace(/\s/g, '')}`)} />
        </Card>
      </FadeIn>

      <FadeIn index={3}>
        <SectionHeader title="Arrival" />
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <View style={{ flex: 1 }}>
            <AppText variant="bodyMedium">Share live location with agent</AppText>
            <AppText variant="caption" color="textSecondary">
              Only shown to your assigned agent in arrival mode. Turn off any time.
            </AppText>
          </View>
          <Toggle value={d.customerSharingLocation} onChange={toggleSharing} label="Share live location" disabled={sharingBusy || d.status === 'delivered'} />
        </Card>
      </FadeIn>

      <FadeIn index={4}>
        <SectionHeader title="Progress" />
        <Card>
          <StatusTimeline status={d.status} delivery={d} />
        </Card>
      </FadeIn>

      {address ? (
        <FadeIn index={5}>
          <SectionHeader title="Your doorstep instructions" action="View address" onAction={() => router.push(`/customer/address/${address.id}`)} />
          <DirectionsList steps={address.structured.directions} dense />
        </FadeIn>
      ) : null}

      {d.isDemo && d.status !== 'delivered' ? (
        <FadeIn index={6}>
          <SectionHeader title="Demo controls" />
          <Card tone="alt" style={{ gap: spacing.sm }}>
            <AppText variant="caption" color="textSecondary">
              For single-device demos. In production, status changes come from the agent app.
            </AppText>
            <View style={{ flexDirection: 'row', gap: spacing.xs }}>
              <Button
                title="Advance status"
                icon="skip-forward"
                size="sm"
                variant="secondary"
                style={{ flex: 1 }}
                onPress={() => {
                  const next = STATUS_ORDER[Math.min(STATUS_ORDER.length - 1, idx + 1)];
                  data.setDeliveryStatus(d.id, next);
                  if (next === 'near') data.updateDelivery(d.id, { remainingMeters: 180, etaMinutes: 2 });
                }}
              />
              <Button title="Open agent app" icon="navigation" size="sm" variant="secondary" style={{ flex: 1 }} onPress={() => router.push(`/agent/delivery/${d.id}`)} />
            </View>
          </Card>
        </FadeIn>
      ) : null}
      <View style={{ height: spacing.lg }} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  map: { height: 240, borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: colors.border, backgroundColor: colors.backgroundAlt },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
