import { router } from 'expo-router';
import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { DeliveryCard } from '@/components/cards/DeliveryCards';
import { ServiceStatusPill } from '@/components/cards/ServiceStatus';
import { AppText } from '@/components/common/AppText';
import { Button } from '@/components/common/Button';
import { Icon, type IconName } from '@/components/common/Icon';
import { Toggle } from '@/components/common/Inputs';
import { Divider, FadeIn, Screen, SectionHeader } from '@/components/common/Layout';
import { PressableScale } from '@/components/common/PressableScale';
import { Avatar, Card, EmptyState, Notice, ProgressBar, Stat } from '@/components/common/Surfaces';
import { colors, radius, spacing } from '@/constants/theme';
import { useApp } from '@/contexts/AppContext';
import { useData } from '@/contexts/DataContext';
import { formatCurrency, formatTime, greeting } from '@/utils/format';

interface Activity {
  at: string;
  icon: IconName;
  text: string;
}

export default function AgentDashboard() {
  const app = useApp();
  const data = useData();
  const today = new Date().toDateString();

  const stats = useMemo(() => {
    const todays = data.deliveries.filter((d) => new Date(d.createdAt).toDateString() === today);
    const done = todays.filter((d) => d.status === 'delivered');
    const pending = todays.filter((d) => d.status !== 'delivered');
    // Success rate = delivered ÷ (delivered + failed attempts). Failed attempts are not
    // tracked in this prototype yet, so in-progress orders are never counted as failures.
    const allDone = data.deliveries.filter((d) => d.status === 'delivered').length;
    const failed = 0;
    return {
      today: todays.length,
      done: done.length,
      pending: pending.length,
      success: allDone + failed ? allDone / (allDone + failed) : 0,
      finished: allDone,
      earned: done.reduce((s, d) => s + d.earnings, 0),
      pendingPay: pending.reduce((s, d) => s + d.earnings, 0),
    };
  }, [data.deliveries, today]);

  const current = data.deliveries.find((d) => d.status !== 'delivered');
  const currentAddress = current ? data.getAddress(current.addressId) : undefined;

  const activity = useMemo<Activity[]>(() => {
    const a: Activity[] = [];
    for (const d of data.deliveries) {
      if (d.deliveredAt) a.push({ at: d.deliveredAt, icon: 'check-circle', text: `Delivered ${d.orderId} to ${d.customerName}` });
      if (d.pickedUpAt) a.push({ at: d.pickedUpAt, icon: 'package', text: `Picked up ${d.orderId}` });
      if (d.assignedAt) a.push({ at: d.assignedAt, icon: 'user-check', text: `Assigned ${d.orderId}` });
    }
    for (const c of data.corrections) a.push({ at: c.createdAt, icon: 'edit-3', text: `Correction saved: ${c.summary}` });
    return a.sort((x, y) => y.at.localeCompare(x.at)).slice(0, 6);
  }, [data.deliveries, data.corrections]);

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
              {app.agentOnline ? 'Receiving deliveries near Jayanagar' : 'Go online to receive new deliveries'}
            </AppText>
          </View>
          <Toggle value={app.agentOnline} onChange={(v) => app.update({ agentOnline: v })} label="Online status" activeColor={colors.success} />
        </Card>
      </FadeIn>

      <FadeIn index={2}>
        <SectionHeader title="Today" />
        <Card style={{ gap: spacing.md }}>
          <View style={{ flexDirection: 'row' }}>
            <Stat label="Deliveries" value={String(stats.today)} />
            <Stat label="Completed" value={String(stats.done)} />
            <Stat label="Pending" value={String(stats.pending)} />
          </View>
          <Divider />
          <View style={{ gap: 6 }}>
            <View style={styles.between}>
              <AppText variant="callout" color="textSecondary">
                Delivery success rate
              </AppText>
              <AppText variant="bodyMedium">{stats.finished ? `${Math.round(stats.success * 100)}%` : '—'}</AppText>
            </View>
            <ProgressBar progress={stats.success} tone="success" />
            <AppText variant="caption" color="textTertiary">
              {stats.finished} delivered · no failed attempts recorded
            </AppText>
          </View>
        </Card>
      </FadeIn>

      <FadeIn index={3}>
        <Card tone="champagne" style={[styles.between, { marginTop: spacing.sm }]}>
          <View>
            <AppText variant="caption" color="textSecondary">
              Earned today
            </AppText>
            <AppText variant="title">{formatCurrency(stats.earned)}</AppText>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <AppText variant="caption" color="textSecondary">
              In progress
            </AppText>
            <AppText variant="subtitle">{formatCurrency(stats.pendingPay)}</AppText>
          </View>
        </Card>
      </FadeIn>

      <FadeIn index={4}>
        <SectionHeader title="Current delivery" action="All" onAction={() => router.push('/agent/deliveries')} />
        {!app.agentOnline ? (
          <Notice tone="neutral" title="Offline" body="Your assigned delivery is paused until you go online." action={<Button title="Go online" size="sm" full={false} onPress={() => app.update({ agentOnline: true })} />} />
        ) : current ? (
          <View style={{ gap: spacing.sm }}>
            <DeliveryCard delivery={current} address={currentAddress} perspective="agent" onPress={() => router.push(`/agent/delivery/${current.id}`)} />
            <View style={{ flexDirection: 'row', gap: spacing.xs }}>
              <Button title="Details" icon="file-text" variant="secondary" style={{ flex: 1 }} onPress={() => router.push(`/agent/delivery/${current.id}`)} />
              <Button title="Navigate" icon="navigation" style={{ flex: 1 }} onPress={() => router.push(`/agent/navigate/${current.id}`)} />
            </View>
          </View>
        ) : (
          <Card>
            <EmptyState icon="inbox" title="No assigned deliveries" body="New orders placed from the customer app appear here." />
          </Card>
        )}
      </FadeIn>

      <FadeIn index={5}>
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

      <FadeIn index={6}>
        <PressableScale onPress={() => router.push({ pathname: '/translate', params: { as: 'agent' } })} style={[styles.between, styles.translateRow]} accessibilityLabel="Open translation console">
          <Icon name="message-circle" size={18} color="blue" />
          <AppText variant="bodyMedium" style={{ flex: 1, marginLeft: spacing.sm }}>
            Talk to a customer in their language
          </AppText>
          <Icon name="chevron-right" size={18} color="textTertiary" />
        </PressableScale>
      </FadeIn>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingTop: spacing.sm, marginBottom: spacing.lg },
  online: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dot: { width: 10, height: 10, borderRadius: 5 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  activity: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm },
  actIcon: { width: 28, height: 28, borderRadius: 9, backgroundColor: colors.backgroundAlt, alignItems: 'center', justifyContent: 'center' },
  translateRow: { marginTop: spacing.lg, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white },
});
