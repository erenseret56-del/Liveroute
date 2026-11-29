import React, { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { AppText } from '@/components/common/AppText';
import { colors, fonts } from '@/constants/theme';

const APath = Animated.createAnimatedComponent(Path);
const ACircle = Animated.createAnimatedComponent(Circle);

const ROUTE = 'M14 50 C 14 34, 30 34, 30 26 S 40 15.6, 43.4 15';
const ROUTE_LEN = 58;

/** Minimal route-inspired mark: an origin dot, a flowing path and a destination ring. */
export function LogoMark({ size = 64, animated = false, light = false }: { size?: number; animated?: boolean; light?: boolean }) {
  const reduced = useReducedMotion();
  const draw = useSharedValue(animated && !reduced ? ROUTE_LEN : 0);
  const pin = useSharedValue(animated && !reduced ? 0 : 1);

  useEffect(() => {
    if (!animated || reduced) return;
    draw.value = withTiming(0, { duration: 1100, easing: Easing.inOut(Easing.cubic) });
    pin.value = withDelay(850, withTiming(1, { duration: 450, easing: Easing.out(Easing.cubic) }));
  }, [animated, reduced, draw, pin]);

  const pathProps = useAnimatedProps(() => ({ strokeDashoffset: draw.value }));
  const ringProps = useAnimatedProps(() => ({ r: 6.5 * pin.value, opacity: pin.value }));
  const dotProps = useAnimatedProps(() => ({ r: 2.6 * pin.value }));
  const stroke = light ? colors.white : colors.navy;

  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Circle cx={14} cy={50} r={4.2} fill={colors.champagne} />
      <APath d={ROUTE} stroke={stroke} strokeWidth={3.4} strokeLinecap="round" fill="none" strokeDasharray={ROUTE_LEN} animatedProps={pathProps} />
      <ACircle cx={50} cy={14} stroke={stroke} strokeWidth={2.4} fill="none" animatedProps={ringProps} />
      <ACircle cx={50} cy={14} fill={colors.champagne} animatedProps={dotProps} />
    </Svg>
  );
}

export function Wordmark({ size = 28, light = false }: { size?: number; light?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
      <AppText style={{ fontFamily: fonts.semibold, fontSize: size, lineHeight: size * 1.2, letterSpacing: -0.6, color: light ? colors.white : colors.navy }}>
        Live
      </AppText>
      <AppText style={{ fontFamily: fonts.regular, fontSize: size, lineHeight: size * 1.2, letterSpacing: -0.6, color: light ? colors.silver : colors.blue }}>
        Route
      </AppText>
    </View>
  );
}
