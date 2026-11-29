import { router } from 'expo-router';
import React from 'react';

import { DeliveryCard } from '@/components/cards/DeliveryCards';
import { Button } from '@/components/common/Button';
import { FadeIn, Header, Screen } from '@/components/common/Layout';
import { EmptyState } from '@/components/common/Surfaces';
import { spacing } from '@/constants/theme';
import { useData } from '@/contexts/DataContext';

/** Navigation tab: pick the active delivery to start full-screen navigation. */
export default function NavigateTab() {
  const data = useData();
  const active = data.deliveries.filter((d) => d.status !== 'delivered');
  return (
    <Screen>
      <Header back={false} overline="Navigation" title="Where to next?" subtitle="Start turn-by-turn guidance built from the customer’s own directions." />
      {active.length ? (
        active.map((d, i) => (
          <FadeIn key={d.id} index={i} style={{ marginBottom: spacing.md, gap: spacing.xs }}>
            <DeliveryCard delivery={d} address={data.getAddress(d.addressId)} perspective="agent" onPress={() => router.push(`/agent/delivery/${d.id}`)} />
            <Button title="Start navigation" icon="navigation" onPress={() => router.push(`/agent/navigate/${d.id}`)} />
          </FadeIn>
        ))
      ) : (
        <EmptyState icon="navigation" title="No active deliveries" body="When a delivery is assigned, its route and doorstep directions appear here." />
      )}
    </Screen>
  );
}
