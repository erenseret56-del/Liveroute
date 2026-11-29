import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { AppText } from '@/components/common/AppText';
import { Icon } from '@/components/common/Icon';
import { PressableScale } from '@/components/common/PressableScale';
import { colors, spacing } from '@/constants/theme';

/** Large microphone control with restrained pulsing rings while listening. */
export function MicButton({ active, onPress, size = 112, disabled, label }: { active: boolean; onPress: () => void; size?: number; disabled?: boolean; label: string }) {
  const reduced = useReducedMotion();
  const r1 = useSharedValue(0);
  const r2 = useSharedValue(0);

  useEffect(() => {
    if (active && !reduced) {
      r1.value = 0;
      r2.value = 0;
      r1.value = withRepeat(withTiming(1, { duration: 2000, easing: Easing.out(Easing.quad) }), -1);
      const t = setTimeout(() => {
        r2.value = withRepeat(withTiming(1, { duration: 2000, easing: Easing.out(Easing.quad) }), -1);
      }, 1000);
      return () => clearTimeout(t);
    }
    cancelAnimation(r1);
    cancelAnimation(r2);
    r1.value = withTiming(0, { duration: 200 });
    r2.value = withTiming(0, { duration: 200 });
  }, [active, reduced, r1, r2]);

  const s1 = useAnimatedStyle(() => ({ opacity: active ? 0.5 * (1 - r1.value) : 0, transform: [{ scale: 1 + r1.value * 0.55 }] }));
  const s2 = useAnimatedStyle(() => ({ opacity: active ? 0.5 * (1 - r2.value) : 0, transform: [{ scale: 1 + r2.value * 0.55 }] }));

  return (
    <View style={{ width: size * 1.7, height: size * 1.7, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={[styles.ring, { width: size, height: size, borderRadius: size / 2 }, s1]} />
      <Animated.View style={[styles.ring, { width: size, height: size, borderRadius: size / 2 }, s2]} />
      <PressableScale
        haptic
        onPress={onPress}
        disabled={disabled}
        accessibilityLabel={label}
        accessibilityState={{ selected: active }}
        scaleTo={0.95}
        style={[
          styles.mic,
          { width: size, height: size, borderRadius: size / 2, backgroundColor: active ? colors.navy : colors.white, borderColor: active ? colors.navy : colors.border },
        ]}
      >
        <Icon name={active ? 'square' : 'mic'} size={size * 0.3} color={active ? 'white' : 'navy'} />
      </PressableScale>
    </View>
  );
}

const BARS = 28;

/**
 * Waveform. Driven by real microphone level (metering) when the platform provides it;
 * otherwise a gentle idle motion that only runs while recording.
 */
export function Waveform({ active, level, hasMetering, height = 56 }: { active: boolean; level: number; hasMetering: boolean; height?: number }) {
  const reduced = useReducedMotion();
  const [bars, setBars] = useState<number[]>(() => Array(BARS).fill(0.08));
  const levelRef = useRef(level);
  useEffect(() => {
    levelRef.current = level;
  }, [level]);

  useEffect(() => {
    if (!active) {
      setBars(Array(BARS).fill(0.08));
      return;
    }
    let tick = 0;
    const t = setInterval(() => {
      tick++;
      setBars((prev) => {
        const lv = hasMetering ? levelRef.current : 0.35 + 0.25 * Math.sin(tick / 3);
        const next = prev.slice(1);
        const jitter = reduced ? 0 : (Math.sin(tick * 1.7) + 1) * 0.12;
        next.push(Math.max(0.08, Math.min(1, lv * (0.75 + jitter))));
        return next;
      });
    }, reduced ? 240 : 90);
    return () => clearInterval(t);
  }, [active, hasMetering, reduced]);

  return (
    <View style={[styles.wave, { height }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {bars.map((b, i) => (
        <View
          key={i}
          style={{
            width: 3,
            borderRadius: 2,
            height: Math.max(4, b * height),
            backgroundColor: active ? (i > BARS - 6 ? colors.champagne : colors.navy) : colors.silver,
            opacity: active ? 0.35 + 0.65 * (i / BARS) : 0.6,
          }}
        />
      ))}
    </View>
  );
}

export function ListeningDot({ active, label }: { active: boolean; label: string }) {
  const reduced = useReducedMotion();
  const o = useSharedValue(1);
  useEffect(() => {
    if (active && !reduced) o.value = withRepeat(withTiming(0.25, { duration: 700 }), -1, true);
    else {
      cancelAnimation(o);
      o.value = 1;
    }
  }, [active, reduced, o]);
  const a = useAnimatedStyle(() => ({ opacity: o.value }));
  return (
    <View style={styles.listening} accessibilityLiveRegion="polite">
      <Animated.View style={[styles.dot, { backgroundColor: active ? colors.error : colors.silver }, a]} />
      <AppText variant="caption" color={active ? 'text' : 'textSecondary'}>
        {label}
      </AppText>
    </View>
  );
}

export interface ProcessStep {
  key: string;
  label: string;
  status: 'pending' | 'active' | 'done' | 'skipped' | 'error';
  detail?: string;
}

/** Elegant multi-step AI processing indicator. */
export function ProcessingSteps({ steps }: { steps: ProcessStep[] }) {
  return (
    <View style={{ gap: spacing.sm }}>
      {steps.map((s) => (
        <View key={s.key} style={styles.stepRow}>
          <StepIcon status={s.status} />
          <View style={{ flex: 1 }}>
            <AppText variant="bodyMedium" color={s.status === 'pending' ? 'textTertiary' : s.status === 'error' ? 'error' : 'text'}>
              {s.label}
            </AppText>
            {s.detail ? (
              <AppText variant="caption" color="textSecondary">
                {s.detail}
              </AppText>
            ) : null}
          </View>
        </View>
      ))}
    </View>
  );
}

function StepIcon({ status }: { status: ProcessStep['status'] }) {
  const reduced = useReducedMotion();
  const rot = useSharedValue(0);
  useEffect(() => {
    if (status === 'active' && !reduced) rot.value = withRepeat(withTiming(360, { duration: 1100, easing: Easing.linear }), -1);
    else {
      cancelAnimation(rot);
      rot.value = 0;
    }
  }, [status, reduced, rot]);
  const a = useAnimatedStyle(() => ({ transform: [{ rotate: `${rot.value}deg` }] }));
  if (status === 'done')
    return (
      <View style={[styles.stepIcon, { backgroundColor: colors.successSoft }]}>
        <Icon name="check" size={14} color="success" />
      </View>
    );
  if (status === 'error')
    return (
      <View style={[styles.stepIcon, { backgroundColor: colors.errorSoft }]}>
        <Icon name="x" size={14} color="error" />
      </View>
    );
  if (status === 'skipped')
    return (
      <View style={[styles.stepIcon, { backgroundColor: colors.backgroundAlt }]}>
        <Icon name="minus" size={14} color="textTertiary" />
      </View>
    );
  if (status === 'active')
    return (
      <Animated.View style={[styles.stepIcon, styles.spinner, a]}>
        <View style={styles.spinnerArc} />
      </Animated.View>
    );
  return <View style={[styles.stepIcon, { borderWidth: 1.5, borderColor: colors.border }]} />;
}

const styles = StyleSheet.create({
  ring: { position: 'absolute', borderWidth: 1.5, borderColor: colors.champagne, backgroundColor: 'rgba(197,173,130,0.08)' },
  mic: { alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  wave: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  listening: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4 },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 36 },
  stepIcon: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  spinner: { borderWidth: 2, borderColor: colors.softBlue },
  spinnerArc: { position: 'absolute', top: -2, left: -2, width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: 'transparent', borderTopColor: colors.navy },
});
