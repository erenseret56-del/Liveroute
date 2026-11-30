import { router } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';

import { OrderCard } from '@/components/cards/OrderCards';
import { Button } from '@/components/common/Button';
import { Segmented } from '@/components/common/Inputs';
import { FadeIn, Header, Screen } from '@/components/common/Layout';
import { EmptyState, Notice } from '@/components/common/Surfaces';
import { spacing } from '@/constants/theme';
import { getPlatform } from '@/constants/platforms';
import { useApp } from '@/contexts/AppContext';
import { useData } from '@/contexts/DataContext';
import { getAdapter } from '@/services/platforms/adapter';

/** Active orders on the selected platform — the only orders considered for matching. */
export default function Orders() {
  const app = useApp();
  const data = useData();
  const [filter, setFilter] = useState<'all' | 'call' | 'memory'>('all');
  const platform = getPlatform(app.platform);
  const adapter = getAdapter(platform.id);
  const all = data.activeOrders(app.platform);
  const list = all.filter((o) => (filter === 'call' ? !!o.callDirections : filter === 'memory' ? !!data.memoryFor(o) : true));

  return (
    <Screen>
      <Header back={false} overline={platform.name} title="Active orders" subtitle="Only these orders are matched against a customer’s call." />
      {adapter.connection === 'demo' ? (
        <Notice tone="warning" icon="play-circle" title="Demo adapter" body={`Sample ${platform.name} orders. Live orders need an authorised ${platform.name} partner integration.`} style={{ marginBottom: spacing.md }} />
      ) : null}
      <Segmented
        options={[
          { value: 'all', label: `All · ${all.length}` },
          { value: 'call', label: 'Call matched' },
          { value: 'memory', label: 'With memory' },
        ]}
        value={filter}
        onChange={setFilter}
      />
      <View style={{ gap: spacing.sm, marginTop: spacing.md }}>
        {list.length ? (
          list.map((o, i) => (
            <FadeIn key={o.id} index={i}>
              <OrderCard order={o} hasMemory={!!data.memoryFor(o)} onPress={() => router.push(`/order/${o.id}`)} />
            </FadeIn>
          ))
        ) : (
          <EmptyState
            icon="package"
            title={filter === 'all' ? 'No active orders' : 'No orders in this view'}
            body={filter === 'all' ? `New ${platform.name} orders appear here.` : 'Try another filter.'}
            action={filter !== 'all' ? <Button title="Show all" variant="secondary" full={false} onPress={() => setFilter('all')} /> : undefined}
          />
        )}
      </View>
    </Screen>
  );
}
