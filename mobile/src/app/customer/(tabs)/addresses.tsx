import { router } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';

import { CoordinatesLine, MANEUVER_ICON } from '@/components/cards/AddressCards';
import { AppText } from '@/components/common/AppText';
import { BottomSheet } from '@/components/common/BottomSheet';
import { Button } from '@/components/common/Button';
import { Icon } from '@/components/common/Icon';
import { FadeIn, Header, Screen, SectionHeader } from '@/components/common/Layout';
import { PressableScale } from '@/components/common/PressableScale';
import { Card, DemoBadge, EmptyState, IconTile, Tag } from '@/components/common/Surfaces';
import { spacing } from '@/constants/theme';
import { useApp } from '@/contexts/AppContext';
import { useData } from '@/contexts/DataContext';
import { draftFromAddress, useDraft } from '@/contexts/DraftContext';
import { useToast } from '@/contexts/ToastContext';
import type { AddressKind, SavedAddress } from '@/types';


const GROUPS: { kind: AddressKind; title: string }[] = [
  { kind: 'home', title: 'Home' },
  { kind: 'work', title: 'Work' },
  { kind: 'other', title: 'Other & saved places' },
];

function AddressItem({ a, onDelete }: { a: SavedAddress; onDelete: () => void }) {
  const data = useData();
  const { reset } = useDraft();
  const toast = useToast();
  const s = a.structured;
  return (
    <Card style={{ gap: spacing.sm }}>
      <PressableScale onPress={() => router.push(`/customer/address/${a.id}`)} accessibilityLabel={`Open ${a.label}`} scaleTo={0.99} style={{ gap: spacing.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <IconTile icon={a.kind === 'home' ? 'home' : a.kind === 'work' ? 'briefcase' : 'map-pin'} tone={a.isDefault ? 'navy' : 'soft'} />
        <View style={{ flex: 1, gap: 2 }}>
          <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
            <AppText variant="subtitle">{a.label}</AppText>
            {a.isDefault ? <Tag label="Default" tone="champagne" /> : null}
            {a.isDemo ? <DemoBadge /> : null}
          </View>
          <AppText variant="callout" color="textSecondary" numberOfLines={1}>
            {a.areaLine}
          </AppText>
        </View>
      </View>
      <View style={{ gap: 4 }}>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <Icon name="star" size={14} color="champagne" />
          <AppText variant="callout">{s.landmarks.length ? s.landmarks.join(', ') : 'No landmark'}</AppText>
        </View>
        {s.directions.slice(0, 4).map((d) => (
          <View key={d.step} style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <Icon name={MANEUVER_ICON[d.maneuver ?? 'other']} size={14} color="blue" />
            <AppText variant="callout" numberOfLines={1} style={{ flex: 1 }}>
              {d.instruction}
            </AppText>
          </View>
        ))}
        {s.visualClues.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 }}>
            {s.visualClues.map((c) => (
              <Tag key={c} label={c} tone="champagne" icon="eye" />
            ))}
          </View>
        ) : null}
        <CoordinatesLine address={a} />
      </View>
      </PressableScale>
      <View style={{ flexDirection: 'row', gap: spacing.xs }}>
        <Button
          title="Edit"
          icon="edit-2"
          size="sm"
          variant="secondary"
          style={{ flex: 1 }}
          onPress={() => {
            reset(draftFromAddress(a));
            router.push('/customer/understanding');
          }}
        />
        <Button
          title={a.isDefault ? 'Default' : 'Set default'}
          icon="check-circle"
          size="sm"
          variant="secondary"
          style={{ flex: 1 }}
          disabled={a.isDefault}
          onPress={() => {
            data.setDefaultAddress(a.id);
            toast(`${a.label} is now your default address`, 'success');
          }}
        />
        <Button title="Delete" icon="trash-2" size="sm" variant="danger" style={{ flex: 1 }} onPress={onDelete} />
      </View>
    </Card>
  );
}

export default function Addresses() {
  const data = useData();
  const app = useApp();
  const { reset } = useDraft();
  const toast = useToast();
  const [toDelete, setToDelete] = useState<SavedAddress | null>(null);

  const add = () => {
    reset({ language: app.customerLanguage, label: 'Other', kind: 'other' });
    router.push('/customer/voice');
  };

  return (
    <Screen>
      <Header back={false} title="Saved addresses" subtitle="Your doorsteps, described in your own words." right={<Button title="Add" icon="plus" size="sm" full={false} onPress={add} />} />
      {!data.hydrated ? null : data.addresses.length === 0 ? (
        <EmptyState icon="map-pin" title="No saved addresses yet" body="Speak your address once and LiveRoute remembers every landmark and turn." action={<Button title="Speak your address" icon="mic" full={false} onPress={add} />} />
      ) : (
        GROUPS.map((g, gi) => {
          const items = data.addresses.filter((a) => a.kind === g.kind);
          if (!items.length) return null;
          return (
            <FadeIn key={g.kind} index={gi}>
              <SectionHeader title={g.title} />
              <View style={{ gap: spacing.sm }}>
                {items.map((a) => (
                  <AddressItem key={a.id} a={a} onDelete={() => setToDelete(a)} />
                ))}
              </View>
            </FadeIn>
          );
        })
      )}

      <BottomSheet
        visible={!!toDelete}
        onClose={() => setToDelete(null)}
        title={`Delete “${toDelete?.label}”?`}
        subtitle="The saved directions, DIGIPIN and agent corrections for this address will be removed from this device."
        footer={
          <View style={{ gap: spacing.xs }}>
            <Button
              title="Delete address"
              variant="danger"
              icon="trash-2"
              onPress={() => {
                if (!toDelete) return;
                data.deleteAddress(toDelete.id);
                toast('Address deleted', 'success');
                setToDelete(null);
              }}
            />
            <Button title="Keep it" variant="secondary" onPress={() => setToDelete(null)} />
          </View>
        }
      >
        <View />
      </BottomSheet>
    </Screen>
  );
}
