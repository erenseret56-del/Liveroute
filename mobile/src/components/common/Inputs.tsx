import React, { useEffect, useState } from 'react';
import { StyleProp, StyleSheet, TextInput, TextInputProps, View, ViewStyle } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { AppText } from '@/components/common/AppText';
import { Icon, type IconName } from '@/components/common/Icon';
import { PressableScale } from '@/components/common/PressableScale';
import { colors, fonts, radius, sizes, spacing } from '@/constants/theme';

export function Chip({ label, selected, onPress, icon, sublabel }: { label: string; selected?: boolean; onPress?: () => void; icon?: IconName; sublabel?: string }) {
  return (
    <PressableScale
      haptic
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      accessibilityLabel={label}
      style={[styles.chip, selected && { backgroundColor: colors.navy, borderColor: colors.navy }]}
    >
      {icon ? <Icon name={icon} size={14} color={selected ? 'white' : 'navy'} /> : null}
      <AppText variant="callout" weight="medium" color={selected ? 'white' : 'text'}>
        {label}
      </AppText>
      {sublabel ? (
        <AppText variant="caption" color={selected ? 'silver' : 'textSecondary'}>
          {sublabel}
        </AppText>
      ) : null}
    </PressableScale>
  );
}

export function Toggle({ value, onChange, label, disabled, activeColor = colors.navy }: { value: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean; activeColor?: string }) {
  const reduced = useReducedMotion();
  const t = useSharedValue(value ? 1 : 0);
  useEffect(() => {
    t.value = reduced ? (value ? 1 : 0) : withTiming(value ? 1 : 0, { duration: 200 });
  }, [value, reduced, t]);
  const track = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(t.value, [0, 1], [colors.silver, activeColor]) }));
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: t.value * 20 }] }));
  return (
    <PressableScale
      haptic
      onPress={() => onChange(!value)}
      disabled={disabled}
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      accessibilityLabel={label}
      hitSlop={8}
    >
      <Animated.View style={[styles.track, track]}>
        <Animated.View style={[styles.knob, knob]} />
      </Animated.View>
    </PressableScale>
  );
}

export interface FieldProps extends TextInputProps {
  label?: string;
  error?: string | null;
  hint?: string;
  icon?: IconName;
  containerStyle?: StyleProp<ViewStyle>;
  right?: React.ReactNode;
}

export function TextField({ label, error, hint, icon, containerStyle, right, multiline, style, onFocus, onBlur, ...rest }: FieldProps) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={[{ gap: 6 }, containerStyle]}>
      {label ? (
        <AppText variant="caption" color="textSecondary">
          {label}
        </AppText>
      ) : null}
      <View
        style={[
          styles.field,
          multiline && { minHeight: 110, alignItems: 'flex-start', paddingVertical: spacing.sm },
          focused && { borderColor: colors.blue },
          !!error && { borderColor: colors.error },
        ]}
      >
        {icon ? <Icon name={icon} size={18} color="textSecondary" /> : null}
        <TextInput
          {...rest}
          multiline={multiline}
          placeholderTextColor={colors.textTertiary}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          accessibilityLabel={rest.accessibilityLabel ?? label}
          style={[styles.input, multiline && { textAlignVertical: 'top', minHeight: 88 }, style]}
        />
        {right}
      </View>
      {error ? (
        <AppText variant="caption" color="error" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : hint ? (
        <AppText variant="caption" color="textTertiary">
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}

export function Segmented<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <View style={styles.segment} accessibilityRole="tablist">
      {options.map((o) => {
        const sel = o.value === value;
        return (
          <PressableScale
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: sel }}
            style={[styles.segmentItem, sel && styles.segmentSel]}
          >
            <AppText variant="callout" weight={sel ? 'semibold' : 'medium'} color={sel ? 'navy' : 'textSecondary'}>
              {o.label}
            </AppText>
          </PressableScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    height: 38,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
  },
  track: { width: 46, height: 26, borderRadius: 13, padding: 3 },
  knob: { width: 20, height: 20, borderRadius: 10, backgroundColor: colors.white },
  field: {
    minHeight: sizes.inputHeight,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    gap: spacing.xs,
  },
  input: { flex: 1, fontFamily: fonts.regular, fontSize: 15.5, color: colors.text, paddingVertical: 10, outlineStyle: 'none' } as never,
  segment: { flexDirection: 'row', backgroundColor: colors.backgroundAlt, borderRadius: 14, padding: 4 },
  segmentItem: { flex: 1, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
  segmentSel: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border },
});
