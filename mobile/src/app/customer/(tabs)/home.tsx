import { router } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';

import { AddressSummaryCard } from '@/components/cards/AddressCards';
import { DeliveryCard } from '@/components/cards/DeliveryCards';
import { ServiceStatusPill } from '@/components/cards/ServiceStatus';
import { AppText } from '@/components/common/AppText';
import { Button } from '@/components/common/Button';
import { Icon, type IconName } from '@/components/common/Icon';
import { TextField } from '@/components/common/Inputs';
import { FadeIn, Screen, SectionHeader } from '@/components/common/Layout';
import { PressableScale } from '@/components/common/PressableScale';
import { Avatar, Card, EmptyState, Notice } from '@/components/common/Surfaces';
import { colors, elevation, radius, spacing } from '@/constants/theme';
import { useApp } from '@/contexts/AppContext';
import { useData } from '@/contexts/DataContext';
import { useDraft } from '@/contexts/DraftContext';
import { useToast } from '@/contexts/ToastContext';
import { getLocationPermission, useCurrentLocation } from '@/hooks/useCurrentLocation';
import { describeError } from '@/services/api/client';
import { reverseGeocode, searchPlaces } from '@/services/maps/maps';
import type { PlaceResult } from '@/types';
import { formatDistance, greeting } from '@/utils/format';

function QuickAction({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <PressableScale onPress={onPress} style={styles.quick} accessibilityLabel={label}>
      <View style={styles.quickIcon}>
        <Icon name={icon} size={18} color="navy" />
      </View>
      <AppText variant="caption" align="center" numberOfLines={2}>
        {label}
      </AppText>
    </PressableScale>
  );
}

export default function CustomerHome() {
  const app = useApp();
  const data = useData();
  const { reset } = useDraft();
  const toast = useToast();
  const loc = useCurrentLocation(false);
  const [area, setArea] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PlaceResult[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  // Only fetch location automatically if permission was already granted (no surprise prompts).
  useEffect(() => {
    getLocationPermission().then((p) => {
      if (p === 'granted') loc.request();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!loc.coordinate) return;
    reverseGeocode(loc.coordinate)
      .then((r) => setArea(r.place ? [r.place.name, r.place.address].filter(Boolean).join(', ') : null))
      .catch(() => setArea(null));
  }, [loc.coordinate]);

  const firstName = app.customerProfile.name.split(' ')[0];
  const defaultAddress = data.addresses.find((a) => a.isDefault) ?? data.addresses[0];
  const active = data.deliveries.filter((d) => d.status !== 'delivered');
  const recent = useMemo(() => {
    const seen = new Set<string>();
    return data.deliveries
      .filter((d) => d.status === 'delivered')
      .map((d) => data.getAddress(d.addressId))
      .filter((a): a is NonNullable<typeof a> => !!a && !seen.has(a.id) && !!seen.add(a.id))
      .slice(0, 3);
  }, [data]);

  const startVoice = () => {
    reset({ language: app.customerLanguage === 'en' ? 'en' : app.customerLanguage });
    router.push('/customer/voice');
  };

  const runSearch = async () => {
    const q = query.trim();
    if (q.length < 3) {
      setSearchError('Type at least 3 characters to search.');
      return;
    }
    setSearchError(null);
    setSearching(true);
    try {
      const r = await searchPlaces(q, loc.coordinate ?? defaultAddress?.coordinate ?? undefined);
      setResults(r);
    } catch (e) {
      setResults(null);
      setSearchError(describeError(e));
    } finally {
      setSearching(false);
    }
  };

  const pickPlace = (p: PlaceResult) => {
    reset({ language: app.customerLanguage, coordinate: p.coordinate, areaLine: [p.name, p.address].filter(Boolean).join(', '), label: 'Other', kind: 'other' });
    setResults(null);
    setQuery('');
    router.push('/customer/voice');
  };

  const placeDemoOrder = () => {
    if (!defaultAddress) {
      toast('Save an address first', 'warning');
      return;
    }
    const d = data.createDelivery(defaultAddress.id, app.customerLanguage, app.customerProfile.name, app.customerProfile.phone);
    toast(`Demo order ${d.orderId} placed`, 'success');
    router.push(`/customer/track/${d.id}`);
  };

  return (
    <Screen>
      <FadeIn style={styles.top}>
        <View style={{ flex: 1 }}>
          <AppText variant="callout" color="textSecondary">
            {greeting()},
          </AppText>
          <AppText variant="headline">{firstName}</AppText>
        </View>
        <ServiceStatusPill />
        <PressableScale onPress={() => router.push('/customer/profile')} accessibilityLabel="Open profile">
          <Avatar name={app.customerProfile.name} size={42} tone="soft" />
        </PressableScale>
      </FadeIn>

      <FadeIn index={1}>
        <AppText variant="display" style={{ marginTop: spacing.lg }}>
          Where should{'\n'}we deliver?
        </AppText>
      </FadeIn>

      <FadeIn index={2} style={{ marginTop: spacing.lg, gap: spacing.sm }}>
        <Card padded={false} style={styles.locCard}>
          <View style={styles.locIcon}>
            <Icon name="navigation" size={16} color="blue" />
          </View>
          <View style={{ flex: 1 }}>
            <AppText variant="caption" color="textSecondary">
              {loc.status === 'ready' ? 'Current location' : 'Delivering to'}
            </AppText>
            {loc.status === 'loading' ? (
              <AppText variant="bodyMedium" color="textSecondary">
                Locating…
              </AppText>
            ) : (
              <AppText variant="bodyMedium" numberOfLines={1}>
                {loc.status === 'ready' ? area ?? 'Location found' : defaultAddress ? `${defaultAddress.label} · ${defaultAddress.areaLine}` : 'No address yet'}
              </AppText>
            )}
          </View>
          {loc.status !== 'ready' && loc.status !== 'loading' ? (
            <Button title={loc.status === 'denied' ? 'Denied' : 'Use GPS'} size="sm" variant="soft" full={false} icon="crosshair" onPress={loc.request} disabled={loc.status === 'denied'} />
          ) : loc.status === 'loading' ? (
            <ActivityIndicator color={colors.navy} />
          ) : null}
        </Card>
        {loc.status === 'denied' ? (
          <Notice tone="warning" title="Location permission denied" body="You can still speak your address and drop the pin manually. Enable location in Settings for faster pin placement." />
        ) : null}

        <TextField
          icon="search"
          placeholder="Search an area, street or landmark"
          value={query}
          onChangeText={(t) => {
            setQuery(t);
            if (!t) setResults(null);
          }}
          onSubmitEditing={runSearch}
          returnKeyType="search"
          error={searchError}
          accessibilityLabel="Search address"
          right={
            query ? (
              <PressableScale onPress={runSearch} accessibilityLabel="Search" hitSlop={8}>
                {searching ? <ActivityIndicator color={colors.navy} /> : <Icon name="arrow-right" size={18} color="navy" />}
              </PressableScale>
            ) : null
          }
        />
        {results ? (
          <Card padded={false} style={{ overflow: 'hidden' }}>
            {results.length ? (
              results.map((r, i) => (
                <PressableScale key={r.id} onPress={() => pickPlace(r)} style={[styles.result, i > 0 && { borderTopWidth: 1, borderTopColor: colors.border }]} accessibilityLabel={`Choose ${r.name}`}>
                  <Icon name="map-pin" size={16} color="blue" />
                  <View style={{ flex: 1 }}>
                    <AppText variant="bodyMedium" numberOfLines={1}>
                      {r.name}
                    </AppText>
                    <AppText variant="caption" color="textSecondary" numberOfLines={1}>
                      {[r.address, r.distanceMeters != null ? formatDistance(r.distanceMeters) : null].filter(Boolean).join(' · ')}
                    </AppText>
                  </View>
                </PressableScale>
              ))
            ) : (
              <AppText variant="callout" color="textSecondary" style={{ padding: spacing.md }}>
                No places found. Try a nearby landmark, or speak your directions instead.
              </AppText>
            )}
          </Card>
        ) : null}
      </FadeIn>

      <FadeIn index={3}>
        <PressableScale onPress={startVoice} haptic style={[styles.voice, elevation.raised]} accessibilityLabel="Speak your address" scaleTo={0.985}>
          <View style={{ flex: 1, gap: 6 }}>
            <AppText variant="overline" color="champagne">
              Voice address
            </AppText>
            <AppText variant="headline" color="white" style={{ fontSize: 22, lineHeight: 28 }}>
              Speak your address
            </AppText>
            <AppText variant="callout" color="silver">
              Describe your doorstep the way you’d tell a friend — any Indian language.
            </AppText>
          </View>
          <View style={styles.voiceMic}>
            <Icon name="mic" size={26} color="navy" />
          </View>
        </PressableScale>
        <PressableScale
          onPress={() => {
            reset({ language: app.customerLanguage });
            router.push({ pathname: '/customer/voice', params: { mode: 'type' } });
          }}
          style={{ alignSelf: 'center', marginTop: spacing.sm, padding: 6 }}
          accessibilityLabel="Type directions instead"
        >
          <AppText variant="callout" color="blue">
            Prefer typing? Enter directions manually
          </AppText>
        </PressableScale>
      </FadeIn>

      {active.length ? (
        <FadeIn index={4}>
          <SectionHeader title="Active delivery" action="All" onAction={() => router.push('/customer/deliveries')} />
          <View style={{ gap: spacing.sm }}>
            {active.slice(0, 2).map((d) => (
              <DeliveryCard key={d.id} delivery={d} address={data.getAddress(d.addressId)} perspective="customer" onPress={() => router.push(`/customer/track/${d.id}`)} />
            ))}
          </View>
        </FadeIn>
      ) : null}

      <FadeIn index={5}>
        <SectionHeader title="Quick actions" />
        <View style={styles.quickRow}>
          <QuickAction icon="shopping-bag" label="Place demo order" onPress={placeDemoOrder} />
          <QuickAction icon="message-circle" label="Translate" onPress={() => router.push('/translate')} />
          <QuickAction icon="bookmark" label="Saved places" onPress={() => router.push('/customer/addresses')} />
          <QuickAction icon="repeat" label="Switch to agent" onPress={() => router.replace('/role')} />
        </View>
      </FadeIn>

      <FadeIn index={6}>
        <SectionHeader title="Saved addresses" action="Manage" onAction={() => router.push('/customer/addresses')} />
        {data.addresses.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }} style={{ marginHorizontal: -spacing.lg, paddingHorizontal: spacing.lg }}>
            {data.addresses.slice(0, 4).map((a) => (
              <View key={a.id} style={{ width: 260 }}>
                <AddressSummaryCard address={a} compact onPress={() => router.push(`/customer/address/${a.id}`)} />
              </View>
            ))}
            <View style={{ width: spacing.lg }} />
          </ScrollView>
        ) : (
          <Card>
            <EmptyState icon="map-pin" title="No saved addresses" body="Speak your address once — LiveRoute remembers it for every future order." />
          </Card>
        )}
      </FadeIn>

      {recent.length ? (
        <FadeIn index={7}>
          <SectionHeader title="Recent delivery locations" />
          <Card padded={false}>
            {recent.map((a, i) => (
              <PressableScale key={a.id} onPress={() => router.push(`/customer/address/${a.id}`)} style={[styles.result, i > 0 && { borderTopWidth: 1, borderTopColor: colors.border }]}>
                <Icon name="clock" size={16} color="textSecondary" />
                <View style={{ flex: 1 }}>
                  <AppText variant="bodyMedium">{a.label}</AppText>
                  <AppText variant="caption" color="textSecondary" numberOfLines={1}>
                    {a.structured.landmarks[0] ? `Near ${a.structured.landmarks[0]} · ` : ''}
                    {a.areaLine}
                  </AppText>
                </View>
                <Icon name="chevron-right" size={16} color="textTertiary" />
              </PressableScale>
            ))}
          </Card>
        </FadeIn>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingTop: spacing.sm },
  locCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md },
  locIcon: { width: 34, height: 34, borderRadius: 11, backgroundColor: colors.softBlue, alignItems: 'center', justifyContent: 'center' },
  voice: { marginTop: spacing.xl, backgroundColor: colors.navy, borderRadius: radius.xl, padding: spacing.xl, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  voiceMic: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: colors.champagne },
  quickRow: { flexDirection: 'row', gap: spacing.sm },
  quick: { flex: 1, alignItems: 'center', gap: 8, paddingVertical: spacing.md, paddingHorizontal: 4, backgroundColor: colors.white, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
  quickIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.backgroundAlt, alignItems: 'center', justifyContent: 'center' },
  result: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md },
});
