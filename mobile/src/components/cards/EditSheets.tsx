import React, { useEffect, useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { BottomSheet } from '@/components/common/BottomSheet';
import { Button, IconButton } from '@/components/common/Button';
import { Chip, TextField } from '@/components/common/Inputs';
import { colors, radius, spacing } from '@/constants/theme';
import type { DirectionStep, Maneuver } from '@/types';

/** Edit a list of short strings (landmarks, visual clues). */
export function EditListSheet({
  visible,
  onClose,
  title,
  items,
  placeholder,
  onSave,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  items: string[];
  placeholder: string;
  onSave: (items: string[]) => void;
}) {
  const [list, setList] = useState(items);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (visible) {
      setList(items);
      setDraft('');
      setError(null);
    }
  }, [visible, items]);

  const add = () => {
    const v = draft.trim();
    if (!v) return setError('Enter a value first.');
    if (list.some((x) => x.toLowerCase() === v.toLowerCase())) return setError('Already added.');
    setList([...list, v]);
    setDraft('');
    setError(null);
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={title}
      footer={
        <Button
          title="Save changes"
          onPress={() => {
            onSave(list);
            onClose();
          }}
        />
      }
    >
      <View style={{ gap: spacing.sm }}>
        {list.length === 0 ? (
          <AppText variant="callout" color="textSecondary">
            Nothing added yet.
          </AppText>
        ) : null}
        {list.map((item, i) => (
          <View key={`${item}-${i}`} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
            <TextField
              containerStyle={{ flex: 1 }}
              value={item}
              onChangeText={(t) => setList(list.map((x, j) => (j === i ? t : x)))}
              accessibilityLabel={`Item ${i + 1}`}
            />
            <IconButton icon="trash-2" label={`Remove ${item}`} onPress={() => setList(list.filter((_, j) => j !== i))} />
          </View>
        ))}
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs, marginTop: spacing.xs }}>
          <TextField containerStyle={{ flex: 1 }} value={draft} onChangeText={setDraft} placeholder={placeholder} error={error} onSubmitEditing={add} returnKeyType="done" />
          <IconButton icon="plus" label="Add" variant="primary" onPress={add} size={52} />
        </View>
      </View>
    </BottomSheet>
  );
}

const MANEUVERS: { value: Maneuver; label: string }[] = [
  { value: 'left', label: 'Left' },
  { value: 'right', label: 'Right' },
  { value: 'straight', label: 'Straight' },
  { value: 'uturn', label: 'U-turn' },
  { value: 'arrive', label: 'Arrive' },
  { value: 'other', label: 'Other' },
];

/** Edit, add or delete direction steps. */
export function EditStepSheet({
  visible,
  onClose,
  step,
  onSave,
  onDelete,
}: {
  visible: boolean;
  onClose: () => void;
  step: DirectionStep | null;
  onSave: (s: { instruction: string; maneuver: Maneuver }) => void;
  onDelete?: () => void;
}) {
  const [instruction, setInstruction] = useState('');
  const [maneuver, setManeuver] = useState<Maneuver>('straight');
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (visible) {
      setInstruction(step?.instruction ?? '');
      setManeuver(step?.maneuver ?? 'straight');
      setError(null);
    }
  }, [visible, step]);

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={step ? `Edit step ${step.step}` : 'Add a direction'}
      footer={
        <View style={{ gap: spacing.xs }}>
          <Button
            title={step ? 'Save step' : 'Add step'}
            onPress={() => {
              if (instruction.trim().length < 3) return setError('Describe the step in a few words.');
              onSave({ instruction: instruction.trim(), maneuver });
              onClose();
            }}
          />
          {step && onDelete ? (
            <Button
              title="Delete step"
              variant="danger"
              icon="trash-2"
              onPress={() => {
                onDelete();
                onClose();
              }}
            />
          ) : null}
        </View>
      }
    >
      <View style={{ gap: spacing.md }}>
        <TextField label="Instruction" value={instruction} onChangeText={setInstruction} placeholder="e.g. Take the second right after the bakery" error={error} />
        <View style={{ gap: 6 }}>
          <AppText variant="caption" color="textSecondary">
            Turn type
          </AppText>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {MANEUVERS.map((m) => (
              <Chip key={m.value} label={m.label} selected={maneuver === m.value} onPress={() => setManeuver(m.value)} />
            ))}
          </View>
        </View>
        {step?.original ? (
          <View style={{ padding: spacing.sm, borderRadius: radius.md, backgroundColor: colors.backgroundAlt }}>
            <AppText variant="caption" color="textSecondary">
              Original words: “{step.original}”
            </AppText>
          </View>
        ) : null}
      </View>
    </BottomSheet>
  );
}

/** Single free-text field sheet. */
export function EditTextSheet({
  visible,
  onClose,
  title,
  value,
  placeholder,
  multiline,
  onSave,
  validate,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  value: string;
  placeholder?: string;
  multiline?: boolean;
  onSave: (v: string) => void;
  validate?: (v: string) => string | null;
}) {
  const [v, setV] = useState(value);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (visible) {
      setV(value);
      setError(null);
    }
  }, [visible, value]);
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={title}
      footer={
        <Button
          title="Save"
          onPress={() => {
            const e = validate?.(v) ?? null;
            setError(e);
            if (e) return;
            onSave(v.trim());
            onClose();
          }}
        />
      }
    >
      <TextField value={v} onChangeText={setV} placeholder={placeholder} multiline={multiline} error={error} autoFocus />
    </BottomSheet>
  );
}
