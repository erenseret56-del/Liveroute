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

export default function CustomerDeliveries() {
  const data = useData();
  const [tab, setTab] = useState<'active' | 'past'>('active');
  const list = data.deliveries.filter((d) => (tab === 'active' ? d.status !== 'delivered' : d.status === 'delivered'));
  return (
    <Screen>
      <Header back={false} title="Deliveries" subtitle="Track orders and see how each doorstep was reached." />
      <Segmented
        options={[
          { value: 'active', label: 'Active' },
          { value: 'past', label: 'Delivered' },
        ]}
        value={tab}
        onChange={setTab}
      />
      <View style={{ gap: spacing.sm, marginTop: spacing.md }}>
        {list.length ? (
          list.map((d, i) => (
            <FadeIn key={d.id} index={i}>
              <DeliveryCard delivery={d} address={data.getAddress(d.addressId)} perspective="customer" onPress={() => router.push(`/customer/track/${d.id}`)} />
            </FadeIn>
          ))
        ) : (
          <EmptyState
            icon="package"
            title={tab === 'active' ? 'No active deliveries' : 'No past deliveries'}
            body={tab === 'active' ? 'Place a demo order from Home to try live tracking.' : 'Completed deliveries will appear here.'}
            action={tab === 'active' ? <Button title="Go to Home" variant="secondary" full={false} onPress={() => router.push('/customer/home')} /> : undefined}
          />
        )}
      </View>
    </Screen>
  );
}
