/** Minimal line illustrations — navy strokes with champagne accents. */
import React from 'react';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';

import { colors } from '@/constants/theme';

const N = colors.navy;
const C = colors.champagne;
const S = colors.silver;
const B = colors.blue;

export function VoiceIllustration({ size = 220 }: { size?: number }) {
  const bars = [10, 22, 34, 18, 44, 28, 52, 30, 40, 20, 30, 14, 8];
  return (
    <Svg width={size} height={size} viewBox="0 0 220 220">
      <Circle cx={110} cy={110} r={96} fill={colors.backgroundAlt} />
      <Circle cx={110} cy={110} r={70} stroke={colors.border} strokeWidth={1} fill="none" />
      <G>
        {bars.map((h, i) => (
          <Rect key={i} x={47 + i * 10} y={110 - h / 2} width={4} height={h} rx={2} fill={i > 9 ? C : N} opacity={0.35 + (i / bars.length) * 0.65} />
        ))}
      </G>
      <Rect x={94} y={150} width={32} height={46} rx={16} fill={colors.white} stroke={N} strokeWidth={2} />
      <Line x1={110} y1={162} x2={110} y2={176} stroke={C} strokeWidth={3} strokeLinecap="round" />
    </Svg>
  );
}

export function LandmarkIllustration({ size = 220 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 220 220">
      <Circle cx={110} cy={110} r={96} fill={colors.backgroundAlt} />
      <Path d="M30 150 H 190 M70 60 V 190 M150 40 V 150" stroke={colors.white} strokeWidth={14} strokeLinecap="round" />
      <Path d="M30 150 H 190 M70 60 V 190 M150 40 V 150" stroke={colors.border} strokeWidth={1} />
      <Path d="M70 186 V 150 H 150 V 78" stroke={N} strokeWidth={3.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <G>
        <Path d="M56 112 l14 -14 l14 14 v20 h-28z" fill={colors.white} stroke={B} strokeWidth={2} strokeLinejoin="round" />
        <Line x1={70} y1={98} x2={70} y2={88} stroke={B} strokeWidth={2} />
      </G>
      <Circle cx={150} cy={66} r={13} fill={colors.white} stroke={N} strokeWidth={2.5} />
      <Circle cx={150} cy={66} r={5} fill={C} />
      <Rect x={162} y={96} width={18} height={14} rx={3} fill={B} opacity={0.85} />
      <Circle cx={70} cy={186} r={6} fill={C} />
    </Svg>
  );
}

export function ConnectIllustration({ size = 220 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 220 220">
      <Circle cx={110} cy={110} r={96} fill={colors.backgroundAlt} />
      <Path d="M56 150 C 56 100, 164 120, 164 70" stroke={N} strokeWidth={3} fill="none" strokeDasharray="2 7" strokeLinecap="round" />
      <Circle cx={56} cy={150} r={24} fill={colors.white} stroke={S} strokeWidth={1.5} />
      <Path d="M48 146 l8 -6 l8 6 v10 h-16z" stroke={N} strokeWidth={2} fill="none" strokeLinejoin="round" />
      <Circle cx={164} cy={70} r={24} fill={N} />
      <Path d="M154 74 L174 62 L166 82 L163 75 Z" fill={colors.white} />
      <Rect x={84} y={88} width={52} height={24} rx={12} fill={colors.white} stroke={colors.border} />
      <Circle cx={98} cy={100} r={3} fill={C} />
      <Circle cx={110} cy={100} r={3} fill={C} opacity={0.7} />
      <Circle cx={122} cy={100} r={3} fill={C} opacity={0.4} />
    </Svg>
  );
}

export function RoleIllustration({ kind, size = 72 }: { kind: 'customer' | 'agent'; size?: number }) {
  return kind === 'customer' ? (
    <Svg width={size} height={size} viewBox="0 0 72 72">
      <Circle cx={36} cy={36} r={34} fill={colors.softBlue} />
      <Circle cx={36} cy={29} r={9} stroke={N} strokeWidth={2.2} fill="none" />
      <Path d="M20 54 c2 -10 9 -14 16 -14 s14 4 16 14" stroke={N} strokeWidth={2.2} fill="none" strokeLinecap="round" />
      <Circle cx={53} cy={20} r={5} fill={C} />
    </Svg>
  ) : (
    <Svg width={size} height={size} viewBox="0 0 72 72">
      <Circle cx={36} cy={36} r={34} fill={colors.champagneSoft} />
      <Path d="M22 38 L50 24 L40 52 L36 41 Z" stroke={N} strokeWidth={2.2} fill="none" strokeLinejoin="round" />
      <Path d="M16 56 C 26 50, 30 60, 42 56" stroke={C} strokeWidth={2.2} fill="none" strokeLinecap="round" />
    </Svg>
  );
}
