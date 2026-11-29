import { Feather } from '@expo/vector-icons';
import React from 'react';

import { colors, type ColorName } from '@/constants/theme';

export type IconName = React.ComponentProps<typeof Feather>['name'];

export function Icon({ name, size = 20, color = 'text' }: { name: IconName; size?: number; color?: ColorName }) {
  return <Feather name={name} size={size} color={colors[color]} />;
}
