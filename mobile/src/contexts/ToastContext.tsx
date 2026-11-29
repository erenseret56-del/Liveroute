import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/common/AppText';
import { Icon, type IconName } from '@/components/common/Icon';
import { FadeIn } from '@/components/common/Layout';
import { colors, elevation, MAX_CONTENT_WIDTH, radius, spacing } from '@/constants/theme';

type ToastTone = 'success' | 'error' | 'info' | 'warning';
interface Toast {
  id: number;
  message: string;
  tone: ToastTone;
}

const Ctx = createContext<{ show: (message: string, tone?: ToastTone) => void } | null>(null);

const ICONS: Record<ToastTone, [IconName, string]> = {
  success: ['check-circle', colors.success],
  error: ['alert-circle', colors.error],
  info: ['info', colors.blue],
  warning: ['alert-triangle', colors.warning],
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const counter = useRef(0);
  const insets = useSafeAreaInsets();

  const show = useCallback((message: string, tone: ToastTone = 'info') => {
    const id = ++counter.current;
    setToasts((t) => [...t.slice(-2), { id, message, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);

  const value = useMemo(() => ({ show }), [show]);

  return (
    <Ctx.Provider value={value}>
      {children}
      <View pointerEvents="none" accessibilityLiveRegion="polite" style={[styles.wrap, { top: insets.top + spacing.xs }]}>
        {toasts.map((t) => {
          const [icon, c] = ICONS[t.tone];
          return (
            <FadeIn key={t.id} duration={260} offset={-10} style={[styles.toast, elevation.raised]}>
              <View style={[styles.dot, { backgroundColor: c }]}>
                <Icon name={icon} size={14} color="white" />
              </View>
              <AppText variant="callout" weight="medium" style={{ flex: 1 }}>
                {t.message}
              </AppText>
            </FadeIn>
          );
        })}
      </View>
    </Ctx.Provider>
  );
}

export function useToast() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useToast must be used inside ToastProvider');
  return v.show;
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: spacing.md, right: spacing.md, alignItems: 'center', gap: spacing.xs, zIndex: 1000 },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.white,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
  },
  dot: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
