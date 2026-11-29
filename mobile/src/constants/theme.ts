/**
 * LiveRoute design system.
 * Ivory, beige, metallic navy, champagne and silver. Restrained, precise, editorial.
 */
import { Platform, TextStyle, ViewStyle } from 'react-native';

export const colors = {
  background: '#FAF9F6',
  backgroundAlt: '#F1EFE9',
  white: '#FFFFFF',
  navy: '#243B53',
  navyDeep: '#1B2E42',
  blue: '#557B9D',
  softBlue: '#DCE7EF',
  champagne: '#C5AD82',
  champagneSoft: '#F3ECDF',
  silver: '#C6C9CC',
  text: '#202832',
  textSecondary: '#78818A',
  textTertiary: '#A3A9AF',
  border: '#E6E4DE',
  borderStrong: '#D7D4CC',
  success: '#527B67',
  successSoft: '#E4EDE7',
  warning: '#B18A4A',
  warningSoft: '#F4ECDD',
  error: '#B65C55',
  errorSoft: '#F5E5E3',
  overlay: 'rgba(32, 40, 50, 0.32)',
} as const;

export type ColorName = keyof typeof colors;

export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;

export const spacing = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
  xxxl: 44,
} as const;

export const radius = {
  sm: 10,
  md: 16,
  lg: 20,
  xl: 22,
  pill: 999,
} as const;

/** Consistent control heights. */
export const sizes = {
  buttonHeight: 54,
  buttonHeightSm: 42,
  inputHeight: 52,
  tabBarHeight: 64,
  iconButton: 44,
  screenPadding: 20,
} as const;

type TypeVariant =
  | 'display'
  | 'title'
  | 'headline'
  | 'subtitle'
  | 'body'
  | 'bodyMedium'
  | 'callout'
  | 'caption'
  | 'overline'
  | 'mono';

export const typography: Record<TypeVariant, TextStyle> = {
  display: { fontFamily: fonts.semibold, fontSize: 34, lineHeight: 40, letterSpacing: -0.8 },
  title: { fontFamily: fonts.semibold, fontSize: 26, lineHeight: 32, letterSpacing: -0.5 },
  headline: { fontFamily: fonts.semibold, fontSize: 19, lineHeight: 25, letterSpacing: -0.25 },
  subtitle: { fontFamily: fonts.medium, fontSize: 16, lineHeight: 22, letterSpacing: -0.1 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  bodyMedium: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 22 },
  callout: { fontFamily: fonts.regular, fontSize: 13.5, lineHeight: 19 },
  caption: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 16 },
  overline: {
    fontFamily: fonts.semibold,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  mono: {
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    fontSize: 15,
    letterSpacing: 1.2,
  },
};

/** Soft, low elevation. One level only — the design relies on borders, not shadows. */
export const elevation: Record<'none' | 'soft' | 'raised', ViewStyle> = {
  none: {},
  soft: Platform.select<ViewStyle>({
    web: { boxShadow: '0 1px 2px rgba(32,40,50,0.04), 0 4px 16px rgba(32,40,50,0.04)' } as ViewStyle,
    default: {
      shadowColor: '#202832',
      shadowOpacity: 0.05,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 4 },
      elevation: 1,
    },
  })!,
  raised: Platform.select<ViewStyle>({
    web: { boxShadow: '0 2px 6px rgba(32,40,50,0.06), 0 12px 32px rgba(32,40,50,0.08)' } as ViewStyle,
    default: {
      shadowColor: '#202832',
      shadowOpacity: 0.09,
      shadowRadius: 24,
      shadowOffset: { width: 0, height: 10 },
      elevation: 4,
    },
  })!,
};

export const motion = {
  fast: 180,
  base: 280,
  slow: 480,
  stagger: 60,
} as const;

export const MAX_CONTENT_WIDTH = 560;
