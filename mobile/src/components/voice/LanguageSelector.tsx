import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { BottomSheet } from '@/components/common/BottomSheet';
import { Icon } from '@/components/common/Icon';
import { Chip } from '@/components/common/Inputs';
import { PressableScale } from '@/components/common/PressableScale';
import { colors, radius, spacing } from '@/constants/theme';
import { getLanguage, LANGUAGES } from '@/constants/languages';
import type { LanguageCode } from '@/types';

/** Horizontal chip row for quick language switching. */
export function LanguageChips({ value, onChange }: { value: LanguageCode; onChange: (l: LanguageCode) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs, paddingRight: spacing.lg }}>
      {LANGUAGES.map((l) => (
        <Chip key={l.code} label={l.native === l.label ? l.label : `${l.label} · ${l.native}`} selected={l.code === value} onPress={() => onChange(l.code)} />
      ))}
    </ScrollView>
  );
}

/** Compact field that opens a full language sheet. */
export function LanguagePicker({ value, onChange, label = 'Language', title = 'Choose language' }: { value: LanguageCode; onChange: (l: LanguageCode) => void; label?: string; title?: string }) {
  const [open, setOpen] = useState(false);
  const lang = getLanguage(value);
  return (
    <>
      <PressableScale onPress={() => setOpen(true)} style={styles.field} accessibilityLabel={`${label}: ${lang.label}. Change`}>
        <Icon name="globe" size={16} color="blue" />
        <View style={{ flex: 1 }}>
          <AppText variant="caption" color="textSecondary">
            {label}
          </AppText>
          <AppText variant="bodyMedium">
            {lang.label}
            {lang.native !== lang.label ? `  ·  ${lang.native}` : ''}
          </AppText>
        </View>
        <Icon name="chevron-down" size={18} color="textSecondary" />
      </PressableScale>
      <BottomSheet visible={open} onClose={() => setOpen(false)} title={title}>
        <View style={{ gap: 6 }}>
          {LANGUAGES.map((l) => {
            const sel = l.code === value;
            return (
              <PressableScale
                key={l.code}
                onPress={() => {
                  onChange(l.code);
                  setOpen(false);
                }}
                accessibilityState={{ selected: sel }}
                style={[styles.option, sel && { borderColor: colors.navy, backgroundColor: colors.white }]}
              >
                <View style={{ flex: 1 }}>
                  <AppText variant="bodyMedium">{l.label}</AppText>
                  <AppText variant="callout" color="textSecondary">
                    {l.native}
                  </AppText>
                </View>
                {sel ? <Icon name="check" size={18} color="navy" /> : null}
              </PressableScale>
            );
          })}
        </View>
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
});
