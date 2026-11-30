import { router } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';

import { OrderCard } from '@/components/cards/OrderCards';
import { Segmented } from '@/components/common/Inputs';
import { FadeIn, Header, Screen } from '@/components/common/Layout';
import { Button } from '@/components/common/Button';
import { EmptyState } from '@/components/common/Surfaces';
import { spacing } from '@/constants/theme';
import { useApp } from '@/contexts/AppContext';
import { useData } from '@/contexts/DataContext';

/** Completed deliveries across platforms, with a shortcut to record a correction. */
export default function History() {
  const app = useApp();
  const data = useData();
  const [scope, setScope] = useState<'platform' | 'all'>('platform');
  const list = data.deliveredOrders().filter((o) => scope === 'all' || o.platform === app.platform);

  return (
    <Screen>
      <Header back={false} title="Delivery history" subtitle="Completed deliveries. Add a voice correction while it’s fresh." />
      <Segmented
        options={[
          { value: 'platform', label: 'This platform' },
          { value: 'all', label: 'All platforms' },
        ]}
        value={scope}
        onChange={setScope}
      />
      <View style={{ gap: spacing.sm, marginTop: spacing.md }}>
        {list.length ? (
          list.map((o, i) => (
            <FadeIn key={o.id} index={i} style={{ gap: spacing.xs }}>
              <OrderCard order={o} hasMemory={!!data.memoryFor(o)} onPress={() => router.push(`/order/${o.id}`)} />
              <Button title="Record a voice correction" icon="mic" size="sm" variant="ghost" onPress={() => router.push(`/correction/${o.id}`)} />
            </FadeIn>
          ))
        ) : (
          <EmptyState icon="clock" title="No completed deliveries" body="Delivered orders appear here." />
        )}
      </View>
    </Screen>
  );
}
