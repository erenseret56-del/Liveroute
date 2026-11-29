import React from 'react';
import { View } from 'react-native';

import { Icon, type IconName } from '@/components/common/Icon';
import { MARKER_COLORS, type MarkerKind } from '@/components/maps/mapTypes';

const ICON: Record<MarkerKind, IconName> = {
  destination: 'home',
  agent: 'navigation',
  landmark: 'star',
  customer: 'user',
  pickup: 'package',
  current: 'crosshair',
};

/** Native marker visual. */
export function MapPin({ kind }: { kind: MarkerKind }) {
  const c = MARKER_COLORS[kind];
  const size = kind === 'destination' ? 36 : kind === 'landmark' ? 28 : 32;
  return (
    <View style={{ alignItems: 'center' }}>
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: c.bg,
          borderWidth: 2.5,
          borderColor: c.ring,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon name={ICON[kind]} size={size * 0.44} color={kind === 'landmark' ? 'warning' : kind === 'pickup' ? 'navy' : 'white'} />
      </View>
      {kind === 'destination' ? <View style={{ width: 2, height: 8, backgroundColor: c.bg, marginTop: -1 }} /> : null}
    </View>
  );
}

export const PIN_SVG: Record<MarkerKind, string> = {
  destination:
    '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
  agent: '<polygon points="3 11 22 2 13 21 11 13 3 11"/>',
  landmark: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
  customer: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  pickup: '<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/>',
  current: '<circle cx="12" cy="12" r="10"/><line x1="22" y1="12" x2="18" y2="12"/><line x1="6" y1="12" x2="2" y2="12"/>',
};
