import { router } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { OrderCard, PlatformMark } from '@/components/cards/OrderCards';
import { ServiceStatusPill } from '@/components/cards/ServiceStatus';
import { AppText } from '@/components/common/AppText';
import { Button } from '@/components/common/Button';
import { Icon, type IconName } from '@/components/common/Icon';
import { Toggle } from '@/components/common/Inputs';
import { Divider, FadeIn, Screen, SectionHeader } from '@/components/common/Layout';
import { PressableScale } from '@/components/common/PressableScale';
import { Avatar, Card, EmptyState, Notice, Stat } from '@/components/common/Surfaces';
import { colors, elevation, radius, spacing } from '@/constants/theme';
import { getPlatform } from '@/constants/platforms';
import { useApp } from '@/contexts/AppContext';
import { useData } from '@/contexts/DataContext';
import { getLocationPermission, useCurrentLocation } from '@/hooks/useCurrentLocation';
import { reverseGeocode } from '@/services/maps/maps';
import { formatCurrency, formatTime, greeting } from '@/utils/format';

interface Activity {
  at: string;
  icon: IconName;
  text: string;
}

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

export default function PartnerHome() {
  const app = useApp();
  const data = useData();
  const loc = useCurrentLocation(false);
  const [area, setArea] = useState<string | null>(null);
  const platform = getPlatform(app.platform);
  const active = data.activeOrders(app.platform);
  const today = new Date().toDateString();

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

  const stats = useMemo(() => {
    const delivered = data.orders.filter((o) => o.status === 'delivered' && o.deliveredAt && new Date(o.deliveredAt).toDateString() === today);
    return {
      active: active.length,
      completed: delivered.length,
      earned: delivered.reduce((s, o) => s + o.earnings, 0),
      pendingPay: active.reduce((s, o) => s + o.earnings, 0),
    };
  }, [data.orders, active, today]);

  const activity = useMemo<Activity[]>(() => {
    const a: Activity[] = [];
    for (const o of data.orders) {
      if (o.deliveredAt) a.push({ at: o.deliveredAt, icon: 'check-circle', text: `Delivered ${o.orderCode} · ${getPlatform(o.platform).name}` });
      else if (o.pickedUpAt && o.platform === app.platform) a.push({ at: o.pickedUpAt, icon: 'package', text: `Picked up ${o.orderCode}` });
    }
    for (const c of data.calls) if (c.matchedOrderId) a.push({ at: c.createdAt, icon: 'phone-call', text: `Call matched to ${data.getOrder(c.matchedOrderId)?.orderCode ?? 'order'}` });
    for (const c of data.corrections) a.push({ at: c.createdAt, icon: 'edit-3', text: `Correction saved: ${c.summary}` });
    return a.sort((x, y) => y.at.localeCompare(x.at)).slice(0, 6);
  }, [data, app.platform]);

  return (
    <Screen>
      <FadeIn style={styles.top}>
        <Avatar name={app.agentProfile.name} size={44} tone="champagne" />
        <View style={{ flex: 1 }}>
          <AppText variant="callout" color="textSecondary">
            {greeting()},
          </AppText>
          <AppText variant="headline">{app.agentProfile.name.split(' ')[0]}</AppText>
        </View>
        <ServiceStatusPill />
      </FadeIn>

      <FadeIn index={1}>
        <Card style={[styles.online, app.agentOnline && { backgroundColor: colors.navy, borderColor: colors.navy }]}>
          <View style={[styles.dot, { backgroundColor: app.agentOnline ? colors.success : colors.silver }]} />
          <View style={{ flex: 1 }}>
            <AppText variant="subtitle" color={app.agentOnline ? 'white' : 'text'}>
              {app.agentOnline ? 'You’re online' : 'You’re offline'}
            </AppText>
            <AppText variant="caption" color={app.agentOnline ? 'silver' : 'textSecondary'}>
              {app.agentOnline ? `Delivering for ${platform.name}` : 'Go online to work on active orders'}
            </AppText>
          </View>
          <Toggle value={app.agentOnline} onChange={(v) => app.update({ agentOnline: v })} label="Online status" activeColor={colors.success} />
        </Card>
      </FadeIn>

      <FadeIn index={2} style={{ marginTop: spacing.sm, gap: spacing.sm }}>
        <PressableScale onPress={() => router.push('/platform')} style={styles.platformRow} accessibilityLabel={`Platform ${platform.name}. Switch platform`}>
          <PlatformMark platform={platform.id} size={36} />
          <View style={{ flex: 1 }}>
            <AppText variant="caption" color="textSecondary">
              Current platform
            </AppText>
            <AppText variant="bodyMedium">{platform.name}</AppText>
          </View>
          <AppText variant="caption" color="blue">
            Switch
          </AppText>
        </PressableScale>
        <Card padded={false} style={styles.locCard}>
          <View style={styles.locIcon}>
            <Icon name="navigation" size={16} color="blue" />
          </View>
          <View style={{ flex: 1 }}>
            <AppText variant="caption" color="textSecondary">
              Current location
            </AppText>
            <AppText variant="bodyMedium" numberOfLines={1} color={loc.status === 'ready' ? 'text' : 'textSecondary'}>
              {loc.status === 'ready' ? area ?? 'Location found' : loc.status === 'loading' ? 'Locating…' : loc.status === 'denied' ? 'Location permission denied' : 'Location not shared yet'}
            </AppText>
          </View>
          {loc.status === 'loading' ? (
            <ActivityIndicator color={colors.navy} />
          ) : loc.status !== 'ready' ? (
            <Button title="Use GPS" size="sm" variant="soft" full={false} icon="crosshair" onPress={loc.request} disabled={loc.status === 'denied'} />
          ) : null}
        </Card>
      </FadeIn>

      <FadeIn index={3}>
        <PressableScale onPress={() => router.push('/find')} haptic style={[styles.hero, elevation.raised]} accessibilityLabel="Find customer" scaleTo={0.985}>
          <View style={{ flex: 1, gap: 6 }}>
            <AppText variant="overline" color="champagne">
              Customer on the line?
            </AppText>
            <AppText variant="headline" color="white" style={{ fontSize: 22, lineHeight: 28 }}>
              Find customer
            </AppText>
            <AppText variant="callout" color="silver">
              Capture their directions with consent. LiveRoute matches them to your {stats.active} active order{stats.active === 1 ? '' : 's'}.
            </AppText>
          </View>
          <View style={styles.heroMic}>
            <Icon name="phone-call" size={24} color="navy" />
          </View>
        </PressableScale>
      </FadeIn>

      <FadeIn index={4}>
        <SectionHeader title="Today" />
        <Card style={{ gap: spacing.md }}>
          <View style={{ flexDirection: 'row' }}>
            <Stat label="Active orders" value={String(stats.active)} hint={platform.name} />
            <Stat label="Completed" value={String(stats.completed)} hint="today" />
            <Stat label="Earned" value={formatCurrency(stats.earned)} hint={`${formatCurrency(stats.pendingPay)} in progress`} />
          </View>
        </Card>
      </FadeIn>

      <FadeIn index={5}>
        <SectionHeader title="Quick actions" />
        <View style={styles.quickGrid}>
          <QuickAction icon="package" label="Active Orders" onPress={() => router.push('/orders')} />
          <QuickAction icon="phone-call" label="Call Assistant" onPress={() => router.push('/find')} />
          <QuickAction icon="bookmark" label="Address Memory" onPress={() => router.push('/memory')} />
        </View>
        <View style={[styles.quickGrid, { marginTop: spacing.sm }]}>
          <QuickAction icon="clock" label="Delivery History" onPress={() => router.push('/history')} />
          <QuickAction icon="mic" label="Voice Corrections" onPress={() => router.push('/corrections')} />
          <QuickAction icon="settings" label="Settings" onPress={() => router.push('/profile')} />
        </View>
      </FadeIn>

      <FadeIn index={6}>
        <SectionHeader title="Active orders" action="All" onAction={() => router.push('/orders')} />
        {!app.agentOnline ? (
          <Notice tone="neutral" title="Offline" body="Go online to work on your active orders." action={<Button title="Go online" size="sm" full={false} onPress={() => app.update({ agentOnline: true })} />} />
        ) : active.length ? (
          <View style={{ gap: spacing.sm }}>
            {active.slice(0, 2).map((o) => (
              <OrderCard key={o.id} order={o} hasMemory={!!data.memoryFor(o)} onPress={() => router.push(`/order/${o.id}`)} />
            ))}
          </View>
        ) : (
          <Card>
            <EmptyState icon="inbox" title="No active orders" body={`New ${platform.name} orders appear here.`} />
          </Card>
        )}
      </FadeIn>

      <FadeIn index={7}>
        <SectionHeader title="Recent activity" />
        <Card padded={false} style={{ paddingHorizontal: spacing.md }}>
          {activity.length ? (
            activity.map((a, i) => (
              <View key={`${a.at}-${i}`}>
                <View style={styles.activity}>
                  <View style={styles.actIcon}>
                    <Icon name={a.icon} size={15} color="navy" />
                  </View>
                  <AppText variant="callout" style={{ flex: 1 }} numberOfLines={2}>
                    {a.text}
                  </AppText>
                  <AppText variant="caption" color="textTertiary">
                    {formatTime(a.at)}
                  </AppText>
                </View>
                {i < activity.length - 1 ? <Divider inset={40} /> : null}
              </View>
            ))
          ) : (
            <AppText variant="callout" color="textSecondary" style={{ padding: spacing.md }}>
              No activity yet.
            </AppText>
          )}
        </Card>
      </FadeIn>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingTop: spacing.sm, marginBottom: spacing.lg },
  online: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dot: { width: 10, height: 10, borderRadius: 5 },
  platformRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white },
  locCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md },
  locIcon: { width: 34, height: 34, borderRadius: 11, backgroundColor: colors.softBlue, alignItems: 'center', justifyContent: 'center' },
  hero: { marginTop: spacing.lg, backgroundColor: colors.navy, borderRadius: radius.xl, padding: spacing.xl, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  heroMic: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: colors.champagne },
  quickGrid: { flexDirection: 'row', gap: spacing.sm },
  quick: { flex: 1, alignItems: 'center', gap: 8, paddingVertical: spacing.md, paddingHorizontal: 4, backgroundColor: colors.white, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
  quickIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.backgroundAlt, alignItems: 'center', justifyContent: 'center' },
  activity: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm },
  actIcon: { width: 28, height: 28, borderRadius: 9, backgroundColor: colors.backgroundAlt, alignItems: 'center', justifyContent: 'center' },
});
