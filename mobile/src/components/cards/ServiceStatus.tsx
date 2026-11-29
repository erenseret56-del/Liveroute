import React, { useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { BottomSheet } from '@/components/common/BottomSheet';
import { Button } from '@/components/common/Button';
import { Divider } from '@/components/common/Layout';
import { PressableScale } from '@/components/common/PressableScale';
import { ListRow, Tag } from '@/components/common/Surfaces';
import { colors, radius, spacing } from '@/constants/theme';
import { useApp } from '@/contexts/AppContext';
import { config } from '@/services/config';

export function useLiveMode() {
  const { services } = useApp();
  const live = services.backend && !!(services.ai || services.stt);
  return { live, services };
}

/** Small pill showing Live vs Demo mode; opens the integration status sheet. */
export function ServiceStatusPill() {
  const { live } = useLiveMode();
  const [open, setOpen] = useState(false);
  return (
    <>
      <PressableScale
        onPress={() => setOpen(true)}
        accessibilityLabel={live ? 'Live services connected. View status' : 'Demo mode. View service status'}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, height: 30, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white }}
      >
        <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: live ? colors.success : colors.warning }} />
        <AppText variant="caption">{live ? 'Live' : 'Demo mode'}</AppText>
      </PressableScale>
      <ServiceStatusSheet visible={open} onClose={() => setOpen(false)} />
    </>
  );
}

export function ServiceStatusSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { services, refreshServices } = useApp();
  const [checking, setChecking] = useState(false);
  const rows: { title: string; ok: boolean; on: string; off: string; icon: React.ComponentProps<typeof ListRow>['icon'] }[] = [
    { title: 'LiveRoute backend', ok: services.backend, on: config.apiUrl ?? '', off: config.apiUrl ? `Unreachable: ${config.apiUrl}` : 'EXPO_PUBLIC_API_URL not set', icon: 'server' },
    { title: 'Speech-to-text', ok: !!services.stt, on: `Provider: ${services.stt}`, off: 'Not configured — type directions or use the labelled demo transcript', icon: 'mic' },
    { title: 'Address AI', ok: !!services.ai, on: `Provider: ${services.ai}`, off: 'On-device rule parser in use', icon: 'cpu' },
    { title: 'Translation', ok: !!services.translation, on: `Provider: ${services.translation}`, off: 'Demo phrasebook only', icon: 'globe' },
    { title: 'Maps & routing', ok: true, on: services.maps === 'google' ? 'Google Maps Platform (via backend)' : 'OpenStreetMap · OSRM routing + Photon search', off: '', icon: 'map' },
    { title: 'Cloud database', ok: !!services.database, on: `Supabase`, off: 'Data stored on this device', icon: 'database' },
  ];
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Service status"
      subtitle="Everything marked Demo uses clearly labelled sample data or on-device fallbacks."
      footer={
        <Button
          title="Check again"
          icon="refresh-cw"
          variant="secondary"
          loading={checking}
          onPress={async () => {
            setChecking(true);
            await refreshServices();
            setChecking(false);
          }}
        />
      }
    >
      <View>
        {rows.map((r, i) => (
          <View key={r.title}>
            <ListRow icon={r.icon} title={r.title} subtitle={r.ok ? r.on : r.off} right={<Tag label={r.ok ? 'Live' : 'Demo'} tone={r.ok ? 'success' : 'warning'} />} />
            {i < rows.length - 1 ? <Divider inset={48} /> : null}
          </View>
        ))}
      </View>
      {services.error ? (
        <AppText variant="caption" color="textSecondary" style={{ marginTop: spacing.sm }}>
          Last error: {services.error}
        </AppText>
      ) : null}
    </BottomSheet>
  );
}
