import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { Button } from '@/components/common/Button';
import { FadeIn, Header, Screen } from '@/components/common/Layout';
import { Card, EmptyState, SourceBadge, Tag } from '@/components/common/Surfaces';
import { spacing } from '@/constants/theme';
import { useData } from '@/contexts/DataContext';
import { formatDateTime } from '@/utils/format';

/** Every spoken correction, newest first, with the address it updated. */
export default function VoiceCorrections() {
  const data = useData();
  const recent = data.deliveredOrders().slice(0, 1)[0];

  return (
    <Screen>
      <Header overline="Voice corrections" title="What you taught LiveRoute" subtitle="Corrections update address memory and are used for future matching and navigation." />
      {data.corrections.length ? (
        <View style={{ gap: spacing.sm }}>
          {data.corrections.map((c, i) => {
            const m = data.getMemory(c.memoryId);
            return (
              <FadeIn key={c.id} index={i}>
                <Card style={{ gap: 6 }} onPress={m ? () => router.push(`/memory/${m.id}`) : undefined} accessibilityLabel={`Correction for ${m?.addressText ?? 'address'}`}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm }}>
                    <AppText variant="bodyMedium" style={{ flex: 1 }} numberOfLines={1}>
                      {m?.addressText ?? 'Address'}
                    </AppText>
                    <AppText variant="caption" color="textSecondary">
                      {formatDateTime(c.createdAt)}
                    </AppText>
                  </View>
                  <AppText variant="callout" style={{ fontStyle: 'italic' }}>
                    “{c.voiceTranscript}”
                  </AppText>
                  <AppText variant="caption" color="textSecondary">
                    {c.summary}
                  </AppText>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    <SourceBadge source={c.source} />
                    {m ? <Tag label={`Memory v${m.version}`} tone="success" icon="bookmark" /> : null}
                  </View>
                </Card>
              </FadeIn>
            );
          })}
        </View>
      ) : (
        <EmptyState
          icon="mic"
          title="No corrections yet"
          body="After a delivery, say what was different — “gate is behind the dairy shop” — and LiveRoute updates the directions."
          action={recent ? <Button title={`Correct ${recent.orderCode}`} icon="mic" full={false} onPress={() => router.push(`/correction/${recent.id}`)} /> : undefined}
        />
      )}
    </Screen>
  );
}
