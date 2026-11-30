import { router } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { DirectionsList, MANEUVER_ICON } from '@/components/cards/AddressCards';
import { EditListSheet, EditStepSheet, EditTextSheet } from '@/components/cards/EditSheets';
import { AppText } from '@/components/common/AppText';
import { Button } from '@/components/common/Button';
import { Icon, type IconName } from '@/components/common/Icon';
import { Segmented, TextField } from '@/components/common/Inputs';
import { FadeIn, Header, Screen, SectionHeader } from '@/components/common/Layout';
import { PressableScale } from '@/components/common/PressableScale';
import { Card, EmptyState, Notice, ProgressBar, SourceBadge, Tag } from '@/components/common/Surfaces';
import { colors, radius, spacing } from '@/constants/theme';
import { getLanguage } from '@/constants/languages';
import { useDraft } from '@/contexts/DraftContext';
import { parseAddressLocally } from '@/services/ai/localParser';
import type { AddressKind, DirectionStep, StructuredAddress } from '@/types';

function Field({ icon, label, value, onEdit, placeholder }: { icon: IconName; label: string; value: string | null; onEdit: () => void; placeholder: string }) {
  return (
    <PressableScale onPress={onEdit} style={styles.field} accessibilityLabel={`${label}: ${value ?? 'not provided'}. Edit`} scaleTo={0.99}>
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
  | { kind: 'clues' }
  | { kind: 'step'; index: number | null }
  | { kind: 'text'; field: 'houseNumber' | 'floor' | 'gateDescription' | 'additional' }
  | null;

export default function Understanding() {
  const { draft, patch } = useDraft();
  const [sheet, setSheet] = useState<SheetState>(null);
  const s = draft.structured;

  if (!s) {
    return (
      <Screen>
        <Header title="Address details" />
        <EmptyState icon="mic" title="No address captured yet" body="Record or type your directions first." action={<Button title="Speak your address" full={false} onPress={() => router.replace('/customer/voice')} />} />
      </Screen>
    );
  }

  const set = (p: Partial<StructuredAddress>) => patch({ structured: { ...s, ...p } });
  const renumber = (steps: DirectionStep[]) => steps.map((d, i) => ({ ...d, step: i + 1 }));
  const conf = Math.round(s.confidence * 100);

  const addExtraDirections = (text: string) => {
    // Parse the added sentence with the same engine and merge its pieces in.
    const extra = parseAddressLocally(text, s.language);
    set({
      directions: renumber([...s.directions.filter((d) => d.maneuver !== 'arrive'), ...extra.directions, ...s.directions.filter((d) => d.maneuver === 'arrive')]),
      visualClues: [...s.visualClues, ...extra.visualClues.filter((c) => !s.visualClues.includes(c))],
      landmarks: [...s.landmarks, ...extra.landmarks.filter((l) => !s.landmarks.includes(l))],
      floor: s.floor ?? extra.floor,
      houseNumber: s.houseNumber ?? extra.houseNumber,
      gateDescription: s.gateDescription ?? extra.gateDescription,
      additionalInstructions: [s.additionalInstructions, extra.directions.length || extra.visualClues.length ? '' : text].filter(Boolean).join('. '),
      clarificationNeeded: s.clarificationNeeded.filter((q) => {
        if (/landmark/i.test(q)) return !(extra.landmarks.length || s.landmarks.length);
        if (/turn/i.test(q)) return !extra.directions.length;
        if (/gate|door|house number/i.test(q)) return !(extra.visualClues.length || extra.houseNumber);
        return true;
      }),
    });
  };

  const textSheet = sheet?.kind === 'text' ? sheet.field : null;

  return (
    <Screen
      footer={
        <View style={{ gap: spacing.xs }}>
          <Button title="Confirm address" iconRight="arrow-right" onPress={() => router.push('/customer/map-confirm')} />
          <View style={{ flexDirection: 'row', gap: spacing.xs }}>
            <Button title="Re-record" icon="mic" variant="secondary" size="sm" style={{ flex: 1 }} onPress={() => router.back()} />
            <Button title="Add directions" icon="plus" variant="secondary" size="sm" style={{ flex: 1 }} onPress={() => setSheet({ kind: 'text', field: 'additional' })} />
          </View>
        </View>
      }
    >
      <Header overline="Address understanding" title="Here’s what we understood" subtitle="Tap any detail to correct it. The delivery agent sees exactly this." />

      <FadeIn>
        <Card style={{ gap: spacing.sm }}>
          <View style={styles.between}>
            <SourceBadge source={s.source} />
            <AppText variant="caption" color="textSecondary">
              {getLanguage(s.language).label} · confidence {conf}%
            </AppText>
          </View>
          <ProgressBar progress={s.confidence} tone={conf >= 70 ? 'success' : 'champagne'} />
          <AppText variant="callout" color="textSecondary" style={{ fontStyle: 'italic' }}>
            “{s.originalTranscript}”
          </AppText>
        </Card>
      </FadeIn>

      {draft.extractionFallback ? (
        <FadeIn index={1} style={{ marginTop: spacing.sm }}>
          <Notice tone="warning" title="AI service unavailable — used on-device parser" body={draft.extractionFallback} />
        </FadeIn>
      ) : null}

      {s.clarificationNeeded.length ? (
        <FadeIn index={1} style={{ marginTop: spacing.sm }}>
          <Notice
            tone="info"
            icon="help-circle"
            title="A few details would help the agent"
            body={s.clarificationNeeded.map((q) => `• ${q}`).join('\n')}
            action={<Button title="Answer by adding directions" size="sm" variant="secondary" full={false} onPress={() => setSheet({ kind: 'text', field: 'additional' })} />}
          />
        </FadeIn>
      ) : null}

      <FadeIn index={2}>
        <SectionHeader title="Save as" />
        <Segmented<AddressKind>
          options={[
            { value: 'home', label: 'Home' },
            { value: 'work', label: 'Work' },
            { value: 'other', label: 'Other' },
          ]}
          value={draft.kind}
          onChange={(k) => patch({ kind: k, label: k === 'other' ? (draft.label === 'Home' || draft.label === 'Work' ? 'Other' : draft.label) : k === 'home' ? 'Home' : 'Work' })}
        />
        {draft.kind === 'other' ? (
          <TextField containerStyle={{ marginTop: spacing.sm }} label="Custom label" value={draft.label} onChangeText={(t) => patch({ label: t })} placeholder="e.g. Parents’ home" />
        ) : null}
      </FadeIn>

      <FadeIn index={3}>
        <SectionHeader title="Landmark" action="Edit" onAction={() => setSheet({ kind: 'landmarks' })} />
        <Card style={{ gap: spacing.xs }}>
          {s.landmarks.length ? (
            s.landmarks.map((l) => (
              <View key={l} style={[styles.between, { justifyContent: 'flex-start', gap: spacing.sm }]}>
                <Icon name="star" size={16} color="champagne" />
                <AppText variant="subtitle">{l}</AppText>
              </View>
            ))
          ) : (
            <AppText variant="callout" color="textTertiary">
              No landmark detected — add one so the agent can find your street.
            </AppText>
          )}
        </Card>
      </FadeIn>

      <FadeIn index={4}>
        <SectionHeader title="Direction sequence" action="Add step" onAction={() => setSheet({ kind: 'step', index: null })} />
        {s.directions.length ? (
          <View style={{ gap: 8 }}>
            {s.directions.map((d, i) => (
              <PressableScale key={`${d.step}-${d.instruction}`} onPress={() => setSheet({ kind: 'step', index: i })} accessibilityLabel={`Step ${d.step}: ${d.instruction}. Edit`} scaleTo={0.99}>
                <View style={styles.step}>
                  <View style={styles.stepIcon}>
                    <Icon name={MANEUVER_ICON[d.maneuver ?? 'other']} size={15} color="navy" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <AppText variant="caption" color="textSecondary">
                      Direction {d.step}
                    </AppText>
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
            ))}
          </View>
        ) : (
          <Card>
            <DirectionsList steps={[]} />
          </Card>
        )}
      </FadeIn>

      <FadeIn index={5}>
        <SectionHeader title="Visual clues" action="Edit" onAction={() => setSheet({ kind: 'clues' })} />
        <Card>
          {s.visualClues.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {s.visualClues.map((c) => (
                <Tag key={c} label={c} tone="champagne" icon="eye" />
              ))}
            </View>
          ) : (
            <AppText variant="callout" color="textTertiary">
              No visual clues — a gate colour or shop name helps a lot.
            </AppText>
          )}
        </Card>
      </FadeIn>

      <FadeIn index={6}>
        <SectionHeader title="Building & doorstep" />
        <View style={{ gap: 8 }}>
          <Field icon="home" label="House / building number" value={s.houseNumber} placeholder="Not mentioned" onEdit={() => setSheet({ kind: 'text', field: 'houseNumber' })} />
          <Field icon="layers" label="Floor" value={s.floor} placeholder="Not mentioned" onEdit={() => setSheet({ kind: 'text', field: 'floor' })} />
          <Field icon="log-in" label="Gate" value={s.gateDescription} placeholder="Not mentioned" onEdit={() => setSheet({ kind: 'text', field: 'gateDescription' })} />
          <Field icon="file-text" label="Additional delivery instructions" value={s.additionalInstructions || null} placeholder="None" onEdit={() => setSheet({ kind: 'text', field: 'additional' })} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: spacing.md }}>
          <Icon name="info" size={14} color="textTertiary" />
          <AppText variant="caption" color="textSecondary" style={{ flex: 1 }}>
            LiveRoute never invents missing details — empty fields stay empty until you fill them.
          </AppText>
        </View>
      </FadeIn>

      <EditListSheet visible={sheet?.kind === 'landmarks'} onClose={() => setSheet(null)} title="Landmarks" items={s.landmarks} placeholder="e.g. Shiv Mandir" onSave={(landmarks) => set({ landmarks })} />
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
        title={
          textSheet === 'houseNumber' ? 'House / building number' : textSheet === 'floor' ? 'Floor' : textSheet === 'gateDescription' ? 'Gate details' : 'Add directions or instructions'
        }
        value={textSheet === 'houseNumber' ? s.houseNumber ?? '' : textSheet === 'floor' ? s.floor ?? '' : textSheet === 'gateDescription' ? s.gateDescription ?? '' : ''}
        placeholder={textSheet === 'additional' ? 'e.g. Second right after the bakery, ring the bell twice' : ''}
        multiline={textSheet === 'additional'}
        validate={textSheet === 'additional' ? (v) => (v.trim().length < 3 ? 'Type a few words.' : null) : undefined}
        onSave={(v) => {
          if (textSheet === 'additional') addExtraDirections(v);
          else if (textSheet) set({ [textSheet]: v || null } as Partial<StructuredAddress>);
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
