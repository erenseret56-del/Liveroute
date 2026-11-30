import * as Haptics from 'expo-haptics';
import React from 'react';
import { Platform, Pressable, PressableProps, StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export interface PressableScaleProps extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
  scaleTo?: number;
  haptic?: boolean;
}

/** Pressable with restrained scale + opacity feedback. */
export function PressableScale({ style, scaleTo = 0.975, haptic = false, onPressIn, onPressOut, onPress, disabled, ...rest }: PressableScaleProps) {
  const reduced = useReducedMotion();
  const s = useSharedValue(1);
  // Disabled dimming lives inside the animated style; a plain style opacity would be overridden by it.
  const dim = disabled ? 0.45 : 1;
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: s.value }], opacity: dim * (0.85 + 0.15 * ((s.value - scaleTo) / (1 - scaleTo || 1))) }));
  return (
    <AnimatedPressable
      {...rest}
      disabled={disabled}
      accessibilityRole={rest.accessibilityRole ?? 'button'}
      onPressIn={(e) => {
        if (!reduced) s.set(withTiming(scaleTo, { duration: 110 }));
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        s.set(withTiming(1, { duration: 180 }));
        onPressOut?.(e);
      }}
      onPress={(e) => {
        if (haptic && Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
        onPress?.(e);
      }}
      style={[style, animated]}
    />
  );
}
