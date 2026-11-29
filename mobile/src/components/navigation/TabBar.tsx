import type { BottomTabBarProps } from 'expo-router/js-tabs';
import React, { useEffect, useState } from 'react';
import { LayoutChangeEvent, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { AppText } from '@/components/common/AppText';
import { Icon, type IconName } from '@/components/common/Icon';
import { PressableScale } from '@/components/common/PressableScale';
import { colors, MAX_CONTENT_WIDTH, sizes } from '@/constants/theme';

export type TabConfig = Record<string, { label: string; icon: IconName }>;

/** Clean bottom navigation with an animated active indicator. */
export function TabBar({ state, navigateToTab, insets, config }: BottomTabBarProps & { config: TabConfig }) {
  const reduced = useReducedMotion();
  const [width, setWidth] = useState(0);
  const routes = state.routes.filter((r) => config[r.name]);
  const activeName = state.routes[state.index]?.name;
  const activeIdx = Math.max(0, routes.findIndex((r) => r.name === activeName));
  const itemW = routes.length ? width / routes.length : 0;
  const x = useSharedValue(0);

  useEffect(() => {
    const target = activeIdx * itemW + itemW / 2 - 14;
    x.value = reduced || !itemW ? target : withTiming(target, { duration: 280, easing: Easing.out(Easing.cubic) });
  }, [activeIdx, itemW, reduced, x]);

  const indicator = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      <View style={styles.inner} onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)} accessibilityRole="tablist">
        {width > 0 ? <Animated.View style={[styles.indicator, indicator]} /> : null}
        {routes.map((r, i) => {
          const c = config[r.name];
          const focused = i === activeIdx;
          return (
            <PressableScale
              key={r.key}
              haptic
              onPress={() => !focused && navigateToTab(r.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={c.label}
              style={styles.item}
              scaleTo={0.94}
            >
              <Icon name={c.icon} size={21} color={focused ? 'navy' : 'textTertiary'} />
              <AppText variant="caption" color={focused ? 'navy' : 'textTertiary'} style={{ fontSize: 11, marginTop: 3 }}>
                {c.label}
              </AppText>
            </PressableScale>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { backgroundColor: colors.white, borderTopWidth: 1, borderTopColor: colors.border },
  inner: { flexDirection: 'row', height: sizes.tabBarHeight, width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center' },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  indicator: { position: 'absolute', top: 0, width: 28, height: 2.5, borderRadius: 2, backgroundColor: colors.champagne },
});
