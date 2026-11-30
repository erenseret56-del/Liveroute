import { router } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';

import { MemorySummaryCard } from '@/components/cards/AddressCards';
import { TextField } from '@/components/common/Inputs';
import { FadeIn, Header, Screen } from '@/components/common/Layout';
import { EmptyState, Notice } from '@/components/common/Surfaces';
import { spacing } from '@/constants/theme';
import { useData } from '@/contexts/DataContext';

/** Doorstep knowledge learned from calls and spoken corrections, shared across platforms. */
export default function AddressMemoryList() {
  const data = useData();
  const [q, setQ] = useState('');
  const query = q.trim().toLowerCase();
  const list = data.memories.filter((m) => !query || [m.addressText, m.locality, ...m.structured.landmarks].join(' ').toLowerCase().includes(query));

  return (
    <Screen>
      <Header overline="Address memory" title="Learned doorsteps" subtitle="Every correction you speak makes the next delivery here easier — on any platform." />
      <Notice tone="info" icon="bookmark" title="How memory is used" body="When a customer calls, LiveRoute compares their words with these learned directions to find the right order, and shows them during navigation." />
      <TextField icon="search" placeholder="Search address, locality or landmark" value={q} onChangeText={setQ} containerStyle={{ marginTop: spacing.md }} accessibilityLabel="Search address memory" />
      <View style={{ gap: spacing.sm, marginTop: spacing.md }}>
        {list.length ? (
          list.map((m, i) => (
            <FadeIn key={m.id} index={i}>
              <MemorySummaryCard memory={m} corrections={data.correctionsFor(m.id).length} onPress={() => router.push(`/memory/${m.id}`)} />
            </FadeIn>
          ))
        ) : (
          <EmptyState icon="bookmark" title={query ? 'No matches' : 'No learned doorsteps yet'} body={query ? 'Try another search.' : 'After a delivery, record a voice correction to start building address memory.'} />
        )}
      </View>
    </Screen>
  );
}
