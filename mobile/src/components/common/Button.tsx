import React from 'react';
import { ActivityIndicator, StyleSheet, View, ViewStyle, StyleProp } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { Icon, type IconName } from '@/components/common/Icon';
import { PressableScale } from '@/components/common/PressableScale';
import { colors, fonts, radius, sizes, spacing, type ColorName } from '@/constants/theme';

type Variant = 'primary' | 'secondary' | 'ghost' | 'champagne' | 'danger' | 'soft';

const VARIANTS: Record<Variant, { bg: string; fg: ColorName; border?: string }> = {
  primary: { bg: colors.navy, fg: 'white' },
  secondary: { bg: colors.white, fg: 'navy', border: colors.border },
  ghost: { bg: 'transparent', fg: 'navy' },
  champagne: { bg: colors.champagneSoft, fg: 'navy', border: '#E7DCC6' },
  danger: { bg: colors.errorSoft, fg: 'error', border: '#EBCFCB' },
  soft: { bg: colors.softBlue, fg: 'navy' },
};

export interface ButtonProps {
  title: string;
  onPress?: () => void;
  variant?: Variant;
  size?: 'md' | 'sm';
  icon?: IconName;
  iconRight?: IconName;
  loading?: boolean;
  disabled?: boolean;
  full?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

export function Button({ title, onPress, variant = 'primary', size = 'md', icon, iconRight, loading, disabled, full = true, style, accessibilityLabel }: ButtonProps) {
  const v = VARIANTS[variant];
  return (
    <PressableScale
      haptic
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: !!(disabled || loading), busy: !!loading }}
      style={[
        styles.base,
        {
          height: size === 'md' ? sizes.buttonHeight : sizes.buttonHeightSm,
          backgroundColor: v.bg,
          borderColor: v.border ?? 'transparent',
          paddingHorizontal: size === 'md' ? spacing.xl : spacing.md,
          alignSelf: full ? 'stretch' : 'flex-start',
          borderRadius: size === 'md' ? radius.md : 13,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={colors[v.fg]} />
      ) : (
        <View style={styles.row}>
          {icon && <Icon name={icon} size={size === 'md' ? 18 : 16} color={v.fg} />}
          <AppText variant="bodyMedium" color={v.fg} style={[{ fontFamily: fonts.semibold }, size === 'sm' && { fontSize: 14 }]} numberOfLines={1}>
            {title}
          </AppText>
          {iconRight && <Icon name={iconRight} size={size === 'md' ? 18 : 16} color={v.fg} />}
        </View>
      )}
    </PressableScale>
  );
}

export function IconButton({
  icon,
  onPress,
  label,
  variant = 'secondary',
  size = sizes.iconButton,
  active,
  disabled,
}: {
  icon: IconName;
  onPress?: () => void;
  label: string;
  variant?: 'secondary' | 'primary' | 'plain' | 'soft';
  size?: number;
  active?: boolean;
  disabled?: boolean;
}) {
  const bg = active ? colors.navy : variant === 'primary' ? colors.navy : variant === 'soft' ? colors.softBlue : variant === 'plain' ? 'transparent' : colors.white;
  const fg: ColorName = active || variant === 'primary' ? 'white' : 'navy';
  return (
    <PressableScale
      haptic
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={label}
      hitSlop={6}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2.6,
        backgroundColor: bg,
        borderWidth: variant === 'secondary' && !active ? StyleSheet.hairlineWidth * 2 : 0,
        borderColor: colors.border,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon name={icon} size={Math.round(size * 0.43)} color={fg} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
});
