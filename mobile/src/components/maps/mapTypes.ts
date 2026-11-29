import type { StyleProp, ViewStyle } from 'react-native';

import type { LatLng } from '@/types';

export type MarkerKind = 'destination' | 'agent' | 'landmark' | 'customer' | 'pickup' | 'current';

export interface MapMarker {
  id: string;
  coordinate: LatLng;
  kind: MarkerKind;
  title?: string;
}

export interface LiveMapHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  fitAll: () => void;
  animateTo: (c: LatLng, zoom?: number) => void;
}

export interface LiveMapProps {
  style?: StyleProp<ViewStyle>;
  markers: MapMarker[];
  route?: LatLng[] | null;
  /** Progressively draws the route polyline when it first appears. */
  animateRoute?: boolean;
  /** Points to keep in view on first render / fitAll. */
  fitTo?: LatLng[];
  initialCenter: LatLng;
  initialZoom?: number;
  arrivalZone?: { center: LatLng; radius: number } | null;
  /** id of the marker the user can drag (destination pin adjustment). */
  draggableId?: string;
  onMarkerDragEnd?: (id: string, c: LatLng) => void;
  onMapPress?: (c: LatLng) => void;
  showsUserLocation?: boolean;
  /** Keep the camera following this position (navigation). */
  follow?: LatLng | null;
  /** Bottom padding so fitted content isn't hidden by sheets (px). */
  bottomInset?: number;
}

export const MARKER_COLORS: Record<MarkerKind, { bg: string; fg: string; ring: string }> = {
  destination: { bg: '#243B53', fg: '#FFFFFF', ring: '#C5AD82' },
  agent: { bg: '#557B9D', fg: '#FFFFFF', ring: '#FFFFFF' },
  landmark: { bg: '#FFFFFF', fg: '#B18A4A', ring: '#C5AD82' },
  customer: { bg: '#527B67', fg: '#FFFFFF', ring: '#FFFFFF' },
  pickup: { bg: '#F1EFE9', fg: '#243B53', ring: '#C6C9CC' },
  current: { bg: '#557B9D', fg: '#FFFFFF', ring: '#DCE7EF' },
};

export const ROUTE_COLOR = '#243B53';
