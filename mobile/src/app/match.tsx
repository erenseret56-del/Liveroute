import { router } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { MANEUVER_ICON } from '@/components/cards/AddressCards';
import { EditListSheet, EditStepSheet, EditTextSheet } from '@/components/cards/EditSheets';
import { MatchCard } from '@/components/cards/OrderCards';
import { AppText } from '@/components/common/AppText';
import { Button } from '@/components/common/Button';
import { Icon, type IconName } from '@/components/common/Icon';
import { FadeIn, Header, Screen, SectionHeader } from '@/components/common/Layout';
import { PressableScale } from '@/components/common/PressableScale';
import { Card, EmptyState, Notice, ProgressBar, SourceBadge, Tag } from '@/components/common/Surfaces';
import { colors, radius, spacing } from '@/constants/theme';
import { getLanguage } from '@/constants/languages';
import { useApp } from '@/contexts/AppContext';
import { useCall } from '@/contexts/CallContext';
import { useData } from '@/contexts/DataContext';
import { useToast } from '@/contexts/ToastContext';
import { matchOrders } from '@/services/matching/matchOrders';
import type { DirectionStep, StructuredAddress } from '@/types';

function Field({ icon, label, value, onEdit, placeholder }: { icon: IconName; label: string; value: string | null; onEdit: () => void; placeholder: string }) {
  return (
    <PressableScale onPress={onEdit} style={styles.field} accessibilityLabel={`${label}: ${value ?? 'not mentioned'}. Edit`} scaleTo={0.99}>
      <Icon name={icon} size={16} color="blue" />
      <View style={{ flex: 1 }}>
        <AppText variant="caption" color="textSecondary">
          {label}
        </AppText>
        <AppText variant="bodyMedium" color={value ? 'text' : 'textTertiary'}>
          {value || placeholder}
        </AppText>
      </View>
      <Icon name="edit-2" size={14} color="textTertiary" />
    </PressableScale>
  );
}

type SheetState =
  | { kind: 'landmarks' }
  | { kind: 'streets' }
  | { kind: 'clues' }
  | { kind: 'step'; index: number | null }
  | { kind: 'text'; field: 'buildingDescription' | 'floor' | 'gateDescription' | 'additionalInstructions' }
  | null;

/** Review what the customer said, then pick which active order they are. */
export default function Match() {
  const app = useApp();
  const data = useData();
  const toast = useToast();
  const { call, patch } = useCall();
  const [sheet, setSheet] = useState<SheetState>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [rematching, setRematching] = useState(false);
  const [dirty, setDirty] = useState(false);
  const s = call.structured;
  const m = call.match;

  if (!s || !m) {
    return (
      <Screen>
        <Header title="Match customer" />
        <EmptyState icon="phone-call" title="No call captured yet" body="Capture the customer’s directions first." action={<Button title="Open call assistant" full={false} onPress={() => router.replace('/find')} />} />
      </Screen>
    );
  }

  const set = (p: Partial<StructuredAddress>) => {
    patch({ structured: { ...s, ...p } });
    setDirty(true);
  };
  const renumber = (steps: DirectionStep[]) => steps.map((d, i) => ({ ...d, step: i + 1 }));

  const rematch = async () => {
    setRematching(true);
    const result = await matchOrders(s, data.activeOrders(app.platform), data.memories, null, !!app.services.ai);
    patch({ match: result });
    setSelected(null);
    setDirty(false);
    setRematching(false);
    toast('Matching updated with your edits', 'success');
  };

  const confirm = () => {
    if (!selected || !call.callId) return;
    data.confirmMatch(call.callId, selected, s);
    const order = data.getOrder(selected);
    toast(`Customer confirmed: ${order?.orderCode ?? ''}`, 'success');
    router.replace(`/navigate/${selected}`);
  };

  const textSheet = sheet?.kind === 'text' ? sheet.field : null;
  const top = m.candidates[0];

  return (
    <Screen
      footer={
        <View style={{ gap: spacing.xs }}>
          <Button title={selected ? 'Confirm customer & navigate' : 'Select the customer to continue'} icon="navigation" onPress={confirm} disabled={!selected || dirty} />
          <Button title="None of these — capture again" variant="ghost" icon="rotate-ccw" onPress={() => router.back()} />
        </View>
      }
    >
      <Header overline="Customer matching" title="Who is calling?" subtitle="Compare the clues, then confirm the right order. LiveRoute never picks for you." />

      <FadeIn>
        <Card style={{ gap: spacing.sm }}>
          <View style={styles.between}>
            <SourceBadge source={s.source} />
            <AppText variant="caption" color="textSecondary">
              {getLanguage(s.language).label} · understanding {Math.round(s.confidence * 100)}%
            </AppText>
          </View>
          <ProgressBar progress={s.confidence} tone={s.confidence >= 0.7 ? 'success' : 'champagne'} />
          <AppText variant="callout" color="textSecondary" style={{ fontStyle: 'italic' }}>
            “{s.originalTranscript}”
          </AppText>
        </Card>
      </FadeIn>

      {call.extractionFallback ? (
        <Notice tone="warning" title="AI unavailable — used on-device parser" body={call.extractionFallback} style={{ marginTop: spacing.sm }} />
      ) : null}

      <FadeIn index={1}>
        <SectionHeader title="What the customer said" />
        <View style={{ gap: 8 }}>
          <Field icon="star" label="Landmarks" value={s.landmarks.join(', ') || null} placeholder="None detected — tap to add" onEdit={() => setSheet({ kind: 'landmarks' })} />
          <Field icon="git-commit" label="Streets" value={s.streets.join(', ') || null} placeholder="None mentioned" onEdit={() => setSheet({ kind: 'streets' })} />
          <Field icon="eye" label="Visual clues" value={s.visualClues.join(', ') || null} placeholder="None mentioned" onEdit={() => setSheet({ kind: 'clues' })} />
          <Field icon="home" label="Building" value={s.buildingDescription} placeholder="Not mentioned" onEdit={() => setSheet({ kind: 'text', field: 'buildingDescription' })} />
          <Field icon="log-in" label="Gate" value={s.gateDescription} placeholder="Not mentioned" onEdit={() => setSheet({ kind: 'text', field: 'gateDescription' })} />
          <Field icon="layers" label="Floor" value={s.floor} placeholder="Not mentioned" onEdit={() => setSheet({ kind: 'text', field: 'floor' })} />
          <Field icon="file-text" label="Other instructions" value={s.additionalInstructions || null} placeholder="None" onEdit={() => setSheet({ kind: 'text', field: 'additionalInstructions' })} />
        </View>
        <SectionHeader title="Directions" action="Add step" onAction={() => setSheet({ kind: 'step', index: null })} />
        <View style={{ gap: 8 }}>
          {s.directions.length ? (
            s.directions.map((d, i) => (
              <PressableScale key={`${d.step}-${d.instruction}`} onPress={() => setSheet({ kind: 'step', index: i })} accessibilityLabel={`Step ${d.step}: ${d.instruction}. Edit`} scaleTo={0.99}>
                <View style={styles.step}>
                  <View style={styles.stepIcon}>
                    <Icon name={MANEUVER_ICON[d.maneuver ?? 'other']} size={15} color="navy" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <AppText variant="bodyMedium">{d.instruction}</AppText>
                    {d.original ? (
                      <AppText variant="caption" color="textTertiary">
                        “{d.original}”
                      </AppText>
                    ) : null}
                  </View>
                  <Icon name="edit-2" size={14} color="textTertiary" />
                </View>
              </PressableScale>
            ))
          ) : (
            <AppText variant="callout" color="textTertiary">
              No turns detected.
            </AppText>
          )}
        </View>
        {dirty ? (
          <Button title="Re-run matching with my edits" icon="refresh-cw" variant="soft" style={{ marginTop: spacing.md }} loading={rematching} onPress={rematch} />
        ) : null}
      </FadeIn>

      <FadeIn index={2}>
        <SectionHeader title={`Ranked customers · ${m.candidates.length} active order${m.candidates.length === 1 ? '' : 's'}`} />
        {m.lowConfidence ? (
          <Notice tone="warning" icon="alert-triangle" title="No confident match" body="The clues don’t clearly fit any active order. Ask the customer for their order number or a nearby landmark before confirming." style={{ marginBottom: spacing.sm }} />
        ) : m.ambiguous ? (
          <Notice tone="warning" icon="help-circle" title="Several orders fit" body="The top candidates score closely. Confirm with the customer (e.g. last digits of the order ID or the gate colour) before choosing." style={{ marginBottom: spacing.sm }} />
        ) : top ? (
          <Notice tone="success" icon="check-circle" title="Likely match found" body="Check the matching clues, then confirm." style={{ marginBottom: spacing.sm }} />
        ) : null}
        {m.fallbackReason ? <Notice tone="neutral" title="AI ranking unavailable" body={`Ranked on-device. ${m.fallbackReason}`} style={{ marginBottom: spacing.sm }} /> : null}
        {dirty ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: spacing.sm }}>
            {rematching ? <ActivityIndicator color={colors.navy} size="small" /> : <Icon name="info" size={14} color="textSecondary" />}
            <AppText variant="caption" color="textSecondary">
              You edited the clues — re-run matching before confirming.
            </AppText>
          </View>
        ) : null}
        <View style={{ gap: spacing.sm }} accessibilityRole="radiogroup">
          {m.candidates.map((c, i) => {
            const order = data.getOrder(c.orderId);
            if (!order) return null;
            return <MatchCard key={c.orderId} rank={i + 1} candidate={c} order={order} selected={selected === c.orderId} onSelect={() => setSelected(c.orderId)} />;
          })}
        </View>
        {!m.candidates.length ? <EmptyState icon="package" title="No active orders" body="There is nothing to match against on this platform." /> : null}
        <View style={{ flexDirection: 'row', gap: 6, marginTop: spacing.md, flexWrap: 'wrap' }}>
          <Tag label={`Ranking: ${m.source === 'gemini' ? 'Gemini + on-device' : 'on-device'}`} tone="neutral" icon="cpu" />
        </View>
      </FadeIn>

      <EditListSheet visible={sheet?.kind === 'landmarks'} onClose={() => setSheet(null)} title="Landmarks" items={s.landmarks} placeholder="e.g. Medical shop" onSave={(landmarks) => set({ landmarks })} />
      <EditListSheet visible={sheet?.kind === 'streets'} onClose={() => setSheet(null)} title="Streets" items={s.streets} placeholder="e.g. 11th Main" onSave={(streets) => set({ streets })} />
      <EditListSheet visible={sheet?.kind === 'clues'} onClose={() => setSheet(null)} title="Visual clues" items={s.visualClues} placeholder="e.g. Blue gate" onSave={(visualClues) => set({ visualClues })} />
      <EditStepSheet
        visible={sheet?.kind === 'step'}
        onClose={() => setSheet(null)}
        step={sheet?.kind === 'step' && sheet.index != null ? s.directions[sheet.index] : null}
        onSave={({ instruction, maneuver }) => {
          if (sheet?.kind !== 'step') return;
          if (sheet.index == null) set({ directions: renumber([...s.directions, { step: 0, instruction, maneuver }]) });
          else set({ directions: renumber(s.directions.map((d, i) => (i === sheet.index ? { ...d, instruction, maneuver } : d))) });
        }}
        onDelete={() => sheet?.kind === 'step' && sheet.index != null && set({ directions: renumber(s.directions.filter((_, i) => i !== sheet.index)) })}
      />
      <EditTextSheet
        visible={!!textSheet}
        onClose={() => setSheet(null)}
        title={textSheet === 'buildingDescription' ? 'Building' : textSheet === 'floor' ? 'Floor' : textSheet === 'gateDescription' ? 'Gate' : 'Other instructions'}
        value={textSheet ? ((s[textSheet] as string | null) ?? '') : ''}
        multiline={textSheet === 'additionalInstructions'}
        onSave={(v) => {
          if (!textSheet) return;
          set({ [textSheet]: textSheet === 'additionalInstructions' ? v : v || null } as Partial<StructuredAddress>);
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  field: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white },
  step: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white },
  stepIcon: { width: 34, height: 34, borderRadius: 11, backgroundColor: colors.softBlue, alignItems: 'center', justifyContent: 'center' },
});
