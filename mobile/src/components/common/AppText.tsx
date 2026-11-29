import React from 'react';
import { Text, TextProps, TextStyle } from 'react-native';

import { colors, fonts, typography, type ColorName } from '@/constants/theme';

export type TextVariant = keyof typeof typography;

export interface AppTextProps extends TextProps {
  variant?: TextVariant;
  color?: ColorName;
  weight?: keyof typeof fonts;
  align?: TextStyle['textAlign'];
}

export function AppText({ variant = 'body', color = 'text', weight, align, style, ...rest }: AppTextProps) {
  return (
    <Text
      {...rest}
      style={[typography[variant], { color: colors[color] }, weight && { fontFamily: fonts[weight] }, align && { textAlign: align }, style]}
    />
  );
}
