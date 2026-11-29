import { router } from 'expo-router';
import React, { useEffect } from 'react';
import { RefreshControl, ScrollView, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { AppText } from '@/components/common/AppText';
import { IconButton } from '@/components/common/Button';
import { PressableScale } from '@/components/common/PressableScale';
import { colors, MAX_CONTENT_WIDTH, motion, sizes, spacing } from '@/constants/theme';

export function Screen({
  children,
  scroll = true,
  edges = ['top'],
  contentStyle,
  background = colors.background,
  footer,
  refreshing,
  onRefresh,
  keyboardShouldPersistTaps = 'handled',
}: {
  children: React.ReactNode;
  scroll?: boolean;
  edges?: Edge[];
  contentStyle?: StyleProp<ViewStyle>;
  background?: string;
  footer?: React.ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  keyboardShouldPersistTaps?: 'handled' | 'always' | 'never';
}) {
  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: background }}>
      {scroll ? (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={[styles.content, contentStyle]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps={keyboardShouldPersistTaps}
          refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.navy} /> : undefined}
        >
          <View style={styles.inner}>{children}</View>
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, contentStyle]}>{children}</View>
      )}
      {footer ? (
        <View style={styles.footer}>
          <View style={styles.inner}>{footer}</View>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

export function Header({
  title,
  subtitle,
  onBack,
  back = true,
  right,
  overline,
}: {
  title?: string;
  subtitle?: string;
  onBack?: () => void;
  back?: boolean;
  right?: React.ReactNode;
  overline?: string;
}) {
  return (
    <View style={styles.header}>
      <View style={styles.headerBar}>
        {back ? (
          <IconButton
            icon="arrow-left"
            label="Go back"
            onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/role')))}
          />
        ) : (
          <View style={{ width: sizes.iconButton }} />
        )}
        <View style={{ flexDirection: 'row', gap: spacing.xs }}>{right}</View>
      </View>
      {(title || overline) && (
        <FadeIn>
          {overline ? (
            <AppText variant="overline" color="champagne" style={{ marginBottom: 6 }}>
              {overline}
            </AppText>
          ) : null}
          {title ? (
            <AppText variant="title" accessibilityRole="header">
              {title}
            </AppText>
          ) : null}
          {subtitle ? (
            <AppText variant="body" color="textSecondary" style={{ marginTop: 6 }}>
              {subtitle}
            </AppText>
          ) : null}
        </FadeIn>
      )}
    </View>
  );
}

/**
 * Fade + slide-up entry on mount. Respects the OS reduced-motion setting.
 * Implemented with shared values rather than Reanimated layout animations: on web,
 * layout-animated views are switched to `position: absolute` when their parent
 * re-renders, which collapses the layout.
 */
export function FadeIn({
  children,
  index = 0,
  style,
  delay,
  duration = motion.slow,
  offset = 14,
}: {
  children: React.ReactNode;
  index?: number;
  style?: StyleProp<ViewStyle>;
  delay?: number;
  duration?: number;
  offset?: number;
}) {
  const reduced = useReducedMotion();
  const p = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (reduced) return;
    p.value = withDelay(delay ?? index * motion.stagger, withTiming(1, { duration, easing: Easing.out(Easing.cubic) }));
    // Run once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const animated = useAnimatedStyle(() => ({ opacity: p.value, transform: [{ translateY: (1 - p.value) * offset }] }));
  return <Animated.View style={[style, animated]}>{children}</Animated.View>;
}

export function SectionHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.section}>
      <AppText variant="overline" color="textSecondary">
        {title}
      </AppText>
      {action && onAction ? (
        <PressableScale onPress={onAction} hitSlop={8} accessibilityLabel={action}>
          <AppText variant="caption" color="blue">
            {action}
          </AppText>
        </PressableScale>
      ) : null}
    </View>
  );
}

export function Divider({ inset = 0, style }: { inset?: number; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ height: StyleSheet.hairlineWidth * 2, backgroundColor: colors.border, marginLeft: inset }, style]} />;
}

export function Spacer({ h = spacing.md }: { h?: number }) {
  return <View style={{ height: h }} />;
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: sizes.screenPadding, paddingBottom: spacing.xxxl, flexGrow: 1 },
  inner: { width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center' },
  footer: {
    paddingHorizontal: sizes.screenPadding,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth * 2,
    borderTopColor: colors.border,
    backgroundColor: colors.background,
  },
  header: { paddingTop: spacing.xs, paddingBottom: spacing.lg, gap: spacing.lg },
  headerBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  section: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing.xl, marginBottom: spacing.sm },
});
