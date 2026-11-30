import { router } from 'expo-router';
import React, { useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/common/AppText';
import { Wordmark } from '@/components/common/Brand';
import { Button } from '@/components/common/Button';
import { ConnectIllustration, LandmarkIllustration, VoiceIllustration } from '@/components/common/Illustrations';
import { PressableScale } from '@/components/common/PressableScale';
import { colors, MAX_CONTENT_WIDTH, spacing } from '@/constants/theme';
import { useApp } from '@/contexts/AppContext';

const PAGES = [
  { title: 'Every call,\nunderstood.', body: 'Put the customer on speaker. LiveRoute turns their directions — Hinglish, Telugu, Kannada, Tamil and more — into clear steps.', Art: VoiceIllustration },
  { title: 'The right order,\ninstantly.', body: 'Spoken landmarks, turns and gate colours are matched against your active orders on Swiggy, Zomato and other platforms.', Art: LandmarkIllustration },
  { title: 'Every doorstep,\nremembered.', body: 'Navigate hands-free, then say what was different. Your voice note guides the next partner to the same door.', Art: ConnectIllustration },
];

function Dot({ i, x, width }: { i: number; x: SharedValue<number>; width: number }) {
  const a = useAnimatedStyle(() => {
    const p = x.value / width;
    return {
      width: interpolate(p, [i - 1, i, i + 1], [8, 26, 8], 'clamp'),
      opacity: interpolate(p, [i - 1, i, i + 1], [0.35, 1, 0.35], 'clamp'),
    };
  });
  return <Animated.View style={[styles.dot, a]} />;
}

function Page({ i, x, width, page }: { i: number; x: SharedValue<number>; width: number; page: (typeof PAGES)[number] }) {
  const art = useAnimatedStyle(() => {
    const p = x.value / width - i;
    return { opacity: interpolate(p, [-0.6, 0, 0.6], [0, 1, 0], 'clamp'), transform: [{ translateX: interpolate(p, [-1, 0, 1], [60, 0, -60]) }, { scale: interpolate(Math.abs(p), [0, 1], [1, 0.9], 'clamp') }] };
  });
  const text = useAnimatedStyle(() => {
    const p = x.value / width - i;
    return { opacity: interpolate(p, [-0.5, 0, 0.5], [0, 1, 0], 'clamp'), transform: [{ translateX: interpolate(p, [-1, 0, 1], [30, 0, -30]) }] };
  });
  const { Art } = page;
  return (
    <View style={{ width, paddingHorizontal: spacing.xl, justifyContent: 'center' }}>
      <View style={{ maxWidth: MAX_CONTENT_WIDTH, width: '100%', alignSelf: 'center', gap: spacing.xxl }}>
        <Animated.View style={[{ alignItems: 'center' }, art]}>
          <Art size={Math.min(260, width * 0.66)} />
        </Animated.View>
        <Animated.View style={[{ gap: spacing.sm }, text]}>
          <AppText variant="overline" color="champagne">
            {`0${i + 1} — 03`}
          </AppText>
          <AppText variant="display">{page.title}</AppText>
          <AppText variant="body" color="textSecondary" style={{ fontSize: 16, lineHeight: 24 }}>
            {page.body}
          </AppText>
        </Animated.View>
      </View>
    </View>
  );
}

export default function Onboarding() {
  const { width } = useWindowDimensions();
  const { update } = useApp();
  const x = useSharedValue(0);
  const [index, setIndex] = useState(0);
  const scroller = useRef<Animated.ScrollView>(null);

  const onScroll = useAnimatedScrollHandler((e) => {
    x.value = e.contentOffset.x;
  });

  const finish = () => {
    update({ onboarded: true });
    router.replace('/platform');
  };

  const go = (i: number) => {
    scroller.current?.scrollTo({ x: i * width, animated: true });
    setIndex(i);
  };

  const last = index === PAGES.length - 1;

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <View style={styles.top}>
        <Wordmark size={20} />
        {!last ? (
          <PressableScale onPress={finish} hitSlop={10} accessibilityLabel="Skip onboarding">
            <AppText variant="bodyMedium" color="textSecondary">
              Skip
            </AppText>
          </PressableScale>
        ) : (
          <View />
        )}
      </View>
      <Animated.ScrollView
        ref={scroller}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
        style={{ flex: 1 }}
      >
        {PAGES.map((p, i) => (
          <Page key={i} i={i} x={x} width={width} page={p} />
        ))}
      </Animated.ScrollView>
      <View style={styles.bottom}>
        <View style={styles.dots} accessibilityLabel={`Page ${index + 1} of ${PAGES.length}`}>
          {PAGES.map((_, i) => (
            <Dot key={i} i={i} x={x} width={width} />
          ))}
        </View>
        <Button title={last ? 'Get Started' : 'Continue'} iconRight={last ? 'arrow-right' : undefined} onPress={() => (last ? finish() : go(index + 1))} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: spacing.xl, paddingVertical: spacing.sm },
  bottom: { paddingHorizontal: spacing.xl, paddingBottom: spacing.md, gap: spacing.xl, width: '100%', maxWidth: MAX_CONTENT_WIDTH + 48, alignSelf: 'center' },
  dots: { flexDirection: 'row', gap: 6, alignSelf: 'center' },
  dot: { height: 8, borderRadius: 4, backgroundColor: colors.navy },
});
