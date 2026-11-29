import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { Easing, runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/common/AppText';
import { IconButton } from '@/components/common/Button';
import { colors, MAX_CONTENT_WIDTH, radius, spacing } from '@/constants/theme';

/**
 * Modal bottom sheet with a smooth slide/fade presentation and drag-to-dismiss.
 */
export function BottomSheet({
  visible,
  onClose,
  title,
  subtitle,
  children,
  footer,
  scroll = true,
}: {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  scroll?: boolean;
}) {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const [mounted, setMounted] = useState(visible);
  const y = useSharedValue(height);
  const backdrop = useSharedValue(0);

  useEffect(() => {
    const d = reduced ? 0 : 320;
    if (visible) {
      setMounted(true);
      y.value = height;
      requestAnimationFrame(() => {
        y.value = withTiming(0, { duration: d, easing: Easing.out(Easing.cubic) });
        backdrop.value = withTiming(1, { duration: d });
      });
    } else if (mounted) {
      backdrop.value = withTiming(0, { duration: d * 0.8 });
      y.value = withTiming(height, { duration: d * 0.8, easing: Easing.in(Easing.cubic) }, (done) => {
        if (done) runOnJS(setMounted)(false);
      });
      if (reduced) setMounted(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const pan = Gesture.Pan()
    .onUpdate((e) => {
      y.set(Math.max(0, e.translationY));
    })
    .onEnd((e) => {
      if (e.translationY > 120 || e.velocityY > 800) runOnJS(onClose)();
      else y.set(withTiming(0, { duration: 200 }));
    });

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  const backdropStyle = useAnimatedStyle(() => ({ opacity: backdrop.value }));

  if (!mounted) return null;

  const body = (
    <View style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.md }}>{children}</View>
  );

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end' }}>
          <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }, backdropStyle]}>
            <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Close sheet" />
          </Animated.View>
          <Animated.View style={[styles.sheet, { maxHeight: height * 0.9, paddingBottom: Math.max(insets.bottom, spacing.md) }, sheetStyle]}>
            <GestureDetector gesture={pan}>
              <View>
                <View style={styles.grabber} />
                {title ? (
                  <View style={styles.titleRow}>
                    <View style={{ flex: 1 }}>
                      <AppText variant="headline">{title}</AppText>
                      {subtitle ? (
                        <AppText variant="callout" color="textSecondary" style={{ marginTop: 2 }}>
                          {subtitle}
                        </AppText>
                      ) : null}
                    </View>
                    <IconButton icon="x" label="Close" onPress={onClose} size={36} />
                  </View>
                ) : null}
              </View>
            </GestureDetector>
            {scroll ? (
              <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                {body}
              </ScrollView>
            ) : (
              body
            )}
            {footer ? <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.xs }}>{footer}</View> : null}
          </Animated.View>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH + 40,
    alignSelf: 'center',
  },
  grabber: { width: 40, height: 4, borderRadius: 2, backgroundColor: colors.silver, alignSelf: 'center', marginTop: 10, marginBottom: 6 },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, paddingHorizontal: spacing.lg, paddingTop: spacing.xs, paddingBottom: spacing.md },
});
