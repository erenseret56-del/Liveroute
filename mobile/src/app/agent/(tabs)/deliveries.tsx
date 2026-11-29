import { router } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';

import { DeliveryCard } from '@/components/cards/DeliveryCards';
import { Button } from '@/components/common/Button';
import { Segmented } from '@/components/common/Inputs';
import { FadeIn, Header, Screen } from '@/components/common/Layout';
import { EmptyState } from '@/components/common/Surfaces';
import { spacing } from '@/constants/theme';
import { useData } from '@/contexts/DataContext';

export default function AgentDeliveries() {
  const data = useData();
  const [tab, setTab] = useState<'active' | 'done'>('active');
  const list = data.deliveries.filter((d) => (tab === 'active' ? d.status !== 'delivered' : d.status === 'delivered'));
  return (
    <Screen>
      <Header back={false} title="Deliveries" subtitle="Assigned and completed orders." />
      <Segmented
        options={[
          { value: 'active', label: 'Assigned' },
          { value: 'done', label: 'Completed' },
        ]}
        value={tab}
        onChange={setTab}
      />
      <View style={{ gap: spacing.sm, marginTop: spacing.md }}>
        {list.length ? (
          list.map((d, i) => (
            <FadeIn key={d.id} index={i} style={{ gap: spacing.xs }}>
              <DeliveryCard delivery={d} address={data.getAddress(d.addressId)} perspective="agent" onPress={() => router.push(`/agent/delivery/${d.id}`)} />
              {d.status === 'delivered' ? (
                <Button title="Record a correction" icon="mic" size="sm" variant="ghost" onPress={() => router.push(`/agent/correction/${d.id}`)} />
              ) : null}
            </FadeIn>
          ))
        ) : (
          <EmptyState icon="package" title={tab === 'active' ? 'Nothing assigned' : 'No completed deliveries'} body={tab === 'active' ? 'Orders placed in the customer app appear here.' : undefined} />
        )}
      </View>
    </Screen>
  );
}
