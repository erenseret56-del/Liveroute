import React, { useEffect } from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { AppText } from '@/components/common/AppText';
import { Icon, type IconName } from '@/components/common/Icon';
import { PressableScale } from '@/components/common/PressableScale';
import { colors, elevation, radius, spacing, type ColorName } from '@/constants/theme';
import type { ResultSource } from '@/types';
import { initials } from '@/utils/format';

export function Card({
  children,
  style,
  onPress,
  padded = true,
  tone = 'white',
  raised = false,
  accessibilityLabel,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  padded?: boolean;
  tone?: 'white' | 'alt' | 'navy' | 'champagne' | 'soft';
  raised?: boolean;
  accessibilityLabel?: string;
}) {
  const bg = { white: colors.white, alt: colors.backgroundAlt, navy: colors.navy, champagne: colors.champagneSoft, soft: colors.softBlue }[tone];
  const s: StyleProp<ViewStyle> = [
    styles.card,
    { backgroundColor: bg, borderColor: tone === 'navy' ? colors.navy : tone === 'champagne' ? '#E9DFCB' : colors.border },
    padded && { padding: spacing.lg },
    raised ? elevation.soft : null,
    style,
  ];
  if (onPress)
    return (
      <PressableScale onPress={onPress} style={s} accessibilityLabel={accessibilityLabel}>
        {children}
      </PressableScale>
    );
  return <View style={s}>{children}</View>;
}

export type Tone = 'neutral' | 'success' | 'warning' | 'error' | 'info' | 'champagne' | 'navy';
const TONES: Record<Tone, { bg: string; fg: ColorName }> = {
  neutral: { bg: colors.backgroundAlt, fg: 'textSecondary' },
  success: { bg: colors.successSoft, fg: 'success' },
  warning: { bg: colors.warningSoft, fg: 'warning' },
  error: { bg: colors.errorSoft, fg: 'error' },
  info: { bg: colors.softBlue, fg: 'blue' },
  champagne: { bg: colors.champagneSoft, fg: 'warning' },
  navy: { bg: colors.navy, fg: 'white' },
};

export function Tag({ label, tone = 'neutral', icon, style }: { label: string; tone?: Tone; icon?: IconName; style?: StyleProp<ViewStyle> }) {
  const t = TONES[tone];
  return (
    <View style={[styles.tag, { backgroundColor: t.bg }, style]}>
      {icon ? <Icon name={icon} size={11} color={t.fg} /> : null}
      <AppText variant="caption" color={t.fg} style={{ fontSize: 11.5 }} numberOfLines={1}>
        {label}
      </AppText>
    </View>
  );
}

const SOURCE_LABEL: Record<ResultSource, { label: string; tone: Tone; icon: IconName }> = {
  gemini: { label: 'Gemini AI', tone: 'info', icon: 'cpu' },
  'local-parser': { label: 'On-device parser', tone: 'champagne', icon: 'smartphone' },
  sarvam: { label: 'Sarvam AI', tone: 'info', icon: 'mic' },
  whisper: { label: 'Whisper', tone: 'info', icon: 'mic' },
  google: { label: 'Google Maps', tone: 'info', icon: 'map' },
  osm: { label: 'OpenStreetMap', tone: 'neutral', icon: 'map' },
  demo: { label: 'Demo data', tone: 'warning', icon: 'play-circle' },
  manual: { label: 'Typed', tone: 'neutral', icon: 'edit-3' },
};

/** Shows where a result came from. Used everywhere AI/service output is displayed. */
export function SourceBadge({ source, style }: { source: ResultSource; style?: StyleProp<ViewStyle> }) {
  const s = SOURCE_LABEL[source];
  return <Tag label={s.label} tone={s.tone} icon={s.icon} style={style} />;
}

export function DemoBadge({ style }: { style?: StyleProp<ViewStyle> }) {
  return <Tag label="Demo" tone="warning" icon="play-circle" style={style} />;
}

export function Avatar({ name, size = 44, tone = 'navy' }: { name: string; size?: number; tone?: 'navy' | 'champagne' | 'soft' }) {
  const bg = tone === 'navy' ? colors.navy : tone === 'champagne' ? colors.champagneSoft : colors.softBlue;
  const fg: ColorName = tone === 'navy' ? 'white' : 'navy';
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', borderWidth: tone === 'navy' ? 0 : 1, borderColor: colors.border }}>
      <AppText variant="subtitle" color={fg} style={{ fontSize: size * 0.36, lineHeight: size * 0.44 }}>
        {initials(name)}
      </AppText>
    </View>
  );
}

export function IconTile({ icon, tone = 'soft', size = 40 }: { icon: IconName; tone?: 'soft' | 'champagne' | 'navy' | 'alt' | 'success' | 'warning' | 'error'; size?: number }) {
  const map = {
    soft: [colors.softBlue, 'navy'],
    champagne: [colors.champagneSoft, 'warning'],
    navy: [colors.navy, 'white'],
    alt: [colors.backgroundAlt, 'navy'],
    success: [colors.successSoft, 'success'],
    warning: [colors.warningSoft, 'warning'],
    error: [colors.errorSoft, 'error'],
  } as const;
  const [bg, fg] = map[tone];
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.32, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={icon} size={size * 0.45} color={fg} />
    </View>
  );
}

export function ListRow({
  icon,
  title,
  subtitle,
  right,
  onPress,
  chevron = !!onPress,
  destructive,
}: {
  icon?: IconName;
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  onPress?: () => void;
  chevron?: boolean;
  destructive?: boolean;
}) {
  const content = (
    <View style={styles.row}>
      {icon ? <IconTile icon={icon} tone={destructive ? 'error' : 'alt'} size={36} /> : null}
      <View style={{ flex: 1 }}>
        <AppText variant="bodyMedium" color={destructive ? 'error' : 'text'}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="callout" color="textSecondary" numberOfLines={2}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {right}
      {chevron ? <Icon name="chevron-right" size={18} color="textTertiary" /> : null}
    </View>
  );
  return onPress ? (
    <PressableScale onPress={onPress} scaleTo={0.985} accessibilityLabel={title}>
      {content}
    </PressableScale>
  ) : (
    content
  );
}

export function EmptyState({ icon, title, body, action }: { icon: IconName; title: string; body?: string; action?: React.ReactNode }) {
  return (
    <View style={styles.empty}>
      <IconTile icon={icon} tone="alt" size={56} />
      <AppText variant="headline" align="center">
        {title}
      </AppText>
      {body ? (
        <AppText variant="callout" color="textSecondary" align="center" style={{ maxWidth: 300 }}>
          {body}
        </AppText>
      ) : null}
      {action}
    </View>
  );
}

/** Inline notice for errors, permission states and info. */
export function Notice({
  tone = 'info',
  title,
  body,
  icon,
  action,
  style,
}: {
  tone?: 'info' | 'warning' | 'error' | 'success' | 'neutral';
  title: string;
  body?: string;
  icon?: IconName;
  action?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const map = {
    info: [colors.softBlue, 'navy', 'info'],
    warning: [colors.warningSoft, 'warning', 'alert-triangle'],
    error: [colors.errorSoft, 'error', 'alert-circle'],
    success: [colors.successSoft, 'success', 'check-circle'],
    neutral: [colors.backgroundAlt, 'textSecondary', 'info'],
  } as const;
  const [bg, fg, ic] = map[tone];
  return (
    <View style={[styles.notice, { backgroundColor: bg }, style]} accessibilityRole="alert">
      <Icon name={icon ?? (ic as IconName)} size={18} color={fg as ColorName} />
      <View style={{ flex: 1, gap: 2 }}>
        <AppText variant="bodyMedium" color={tone === 'neutral' ? 'text' : (fg as ColorName)}>
          {title}
        </AppText>
        {body ? (
          <AppText variant="callout" color="text" style={{ opacity: 0.8 }}>
            {body}
          </AppText>
        ) : null}
        {action ? <View style={{ marginTop: spacing.xs }}>{action}</View> : null}
      </View>
    </View>
  );
}

export function Skeleton({ width = '100%', height = 14, radiusSize = 8, style }: { width?: number | `${number}%`; height?: number; radiusSize?: number; style?: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotion();
  const o = useSharedValue(0.55);
  useEffect(() => {
    if (reduced) return;
    o.value = withRepeat(withSequence(withTiming(1, { duration: 700 }), withTiming(0.55, { duration: 700 })), -1);
  }, [o, reduced]);
  const a = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View style={[{ width, height, borderRadius: radiusSize, backgroundColor: colors.backgroundAlt }, a, style]} />;
}

export function SkeletonCard() {
  return (
    <Card style={{ gap: spacing.sm }}>
      <Skeleton width="40%" height={12} />
      <Skeleton width="85%" height={18} />
      <Skeleton width="65%" height={14} />
    </Card>
  );
}

export function ProgressBar({ progress, tone = 'navy', height = 6 }: { progress: number; tone?: 'navy' | 'champagne' | 'success'; height?: number }) {
  const reduced = useReducedMotion();
  const w = useSharedValue(0);
  useEffect(() => {
    w.value = reduced ? progress : withTiming(progress, { duration: 650, easing: Easing.out(Easing.cubic) });
  }, [progress, reduced, w]);
  const a = useAnimatedStyle(() => ({ width: `${Math.max(0, Math.min(1, w.value)) * 100}%` }));
  const color = tone === 'navy' ? colors.navy : tone === 'champagne' ? colors.champagne : colors.success;
  return (
    <View style={{ height, borderRadius: height, backgroundColor: colors.backgroundAlt, overflow: 'hidden' }}>
      <Animated.View style={[{ height, borderRadius: height, backgroundColor: color }, a]} />
    </View>
  );
}

export function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <View style={{ flex: 1, gap: 4 }}>
      <AppText variant="caption" color="textSecondary">
        {label}
      </AppText>
      <AppText variant="headline" style={{ fontSize: 22, lineHeight: 28 }}>
        {value}
      </AppText>
      {hint ? (
        <AppText variant="caption" color="textTertiary">
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: 1 },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, alignSelf: 'flex-start' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm, minHeight: 56 },
  empty: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xxl, paddingHorizontal: spacing.lg },
  notice: { flexDirection: 'row', gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, alignItems: 'flex-start' },
});
