import React, { useEffect } from 'react';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { colors } from '@/constants/theme';

const ACircle = Animated.createAnimatedComponent(Circle);
const APath = Animated.createAnimatedComponent(Path);

const CIRC = 2 * Math.PI * 34;
const CHECK = 40;

/** Stroke-drawn success checkmark. */
export function SuccessCheck({ size = 96, color = colors.success }: { size?: number; color?: string }) {
  const reduced = useReducedMotion();
  const ring = useSharedValue(reduced ? 0 : CIRC);
  const tick = useSharedValue(reduced ? 0 : CHECK);
  const scale = useSharedValue(reduced ? 1 : 0.92);

  useEffect(() => {
    if (reduced) return;
    ring.value = withTiming(0, { duration: 700, easing: Easing.out(Easing.cubic) });
    tick.value = withDelay(450, withTiming(0, { duration: 420, easing: Easing.out(Easing.cubic) }));
    scale.value = withTiming(1, { duration: 700, easing: Easing.out(Easing.cubic) });
  }, [reduced, ring, tick, scale]);

  const ringProps = useAnimatedProps(() => ({ strokeDashoffset: ring.value }));
  const tickProps = useAnimatedProps(() => ({ strokeDashoffset: tick.value }));
  const wrap = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Animated.View style={wrap} accessibilityLabel="Success">
      <Svg width={size} height={size} viewBox="0 0 80 80">
        <Circle cx={40} cy={40} r={34} fill={colors.successSoft} />
        <ACircle cx={40} cy={40} r={34} stroke={color} strokeWidth={2.5} fill="none" strokeDasharray={CIRC} animatedProps={ringProps} strokeLinecap="round" transform="rotate(-90 40 40)" />
        <APath d="M27 41 L36 50 L54 31" stroke={color} strokeWidth={3.5} fill="none" strokeLinecap="round" strokeLinejoin="round" strokeDasharray={CHECK} animatedProps={tickProps} />
      </Svg>
    </Animated.View>
  );
}
