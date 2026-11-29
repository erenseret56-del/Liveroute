/**
 * Web map (Leaflet + OpenStreetMap tiles, muted to the LiveRoute palette).
 * Same props/handle as the native LiveMap.
 */
import 'leaflet/dist/leaflet.css';

import L from 'leaflet';
import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { PIN_SVG } from '@/components/maps/MapPin';
import { MARKER_COLORS, ROUTE_COLOR, type LiveMapHandle, type LiveMapProps, type MarkerKind } from '@/components/maps/mapTypes';
import { colors } from '@/constants/theme';

function pinIcon(kind: MarkerKind): L.DivIcon {
  const c = MARKER_COLORS[kind];
  const size = kind === 'destination' ? 36 : kind === 'landmark' ? 28 : 32;
  const stroke = kind === 'landmark' ? '#B18A4A' : kind === 'pickup' ? '#243B53' : '#FFFFFF';
  const svg = `<svg width="${size * 0.46}" height="${size * 0.46}" viewBox="0 0 24 24" fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${PIN_SVG[kind]}</svg>`;
  const stem = kind === 'destination' ? `<div style="width:2px;height:8px;background:${c.bg};margin:-1px auto 0"></div>` : '';
  return L.divIcon({
    className: 'lr-pin',
    html: `<div style="display:flex;flex-direction:column;align-items:center"><div style="width:${size}px;height:${size}px;border-radius:50%;background:${c.bg};border:2.5px solid ${c.ring};display:flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(32,40,50,.18);box-sizing:border-box">${svg}</div>${stem}</div>`,
    iconSize: [size, size + (kind === 'destination' ? 8 : 0)],
    iconAnchor: [size / 2, kind === 'destination' ? size + 8 : size / 2],
  });
}

export const LiveMap = forwardRef<LiveMapHandle, LiveMapProps>(function LiveMap(
  { style, markers, route, animateRoute = true, fitTo, initialCenter, initialZoom = 15, arrivalZone, draggableId, onMarkerDragEnd, onMapPress, follow, bottomInset = 0 },
  ref,
) {
  const host = useRef<React.ComponentRef<typeof View>>(null);
  const map = useRef<L.Map | null>(null);
  const markerLayer = useRef<L.LayerGroup | null>(null);
  const routeLayer = useRef<L.LayerGroup | null>(null);
  const zoneLayer = useRef<L.LayerGroup | null>(null);
  const reduced = useReducedMotion();
  const handlers = useRef({ onMarkerDragEnd, onMapPress });
  handlers.current = { onMarkerDragEnd, onMapPress };

  const fitAll = () => {
    const m = map.current;
    if (!m) return;
    const pts = [...(fitTo ?? []), ...markers.map((x) => x.coordinate), ...(route ?? [])].map((p) => L.latLng(p.latitude, p.longitude));
    if (pts.length > 1) m.fitBounds(L.latLngBounds(pts), { paddingTopLeft: [40, 70], paddingBottomRight: [40, 70 + bottomInset], animate: !reduced, maxZoom: 17 });
    else if (pts.length === 1) m.setView(pts[0], 16, { animate: !reduced });
  };

  useEffect(() => {
    const el = host.current as unknown as HTMLElement | null;
    if (!el || map.current) return;
    const m = L.map(el, { zoomControl: false, attributionControl: true }).setView([initialCenter.latitude, initialCenter.longitude], initialZoom);
    // Standard OSM tiles, softened to the ivory palette with a CSS filter on the tile pane.
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
      className: 'lr-tiles',
    }).addTo(m);
    const tilePane = m.getPane('tilePane');
    if (tilePane) tilePane.style.filter = 'grayscale(0.85) sepia(0.12) brightness(1.04) contrast(0.9)';
    m.attributionControl.setPrefix(false);
    zoneLayer.current = L.layerGroup().addTo(m);
    routeLayer.current = L.layerGroup().addTo(m);
    markerLayer.current = L.layerGroup().addTo(m);
    m.on('click', (e: L.LeafletMouseEvent) => handlers.current.onMapPress?.({ latitude: e.latlng.lat, longitude: e.latlng.lng }));
    map.current = m;
    const ro = new ResizeObserver(() => m.invalidateSize());
    ro.observe(el);
    return () => {
      ro.disconnect();
      m.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Markers
  useEffect(() => {
    const layer = markerLayer.current;
    if (!layer) return;
    layer.clearLayers();
    for (const mk of markers) {
      const lm = L.marker([mk.coordinate.latitude, mk.coordinate.longitude], {
        icon: pinIcon(mk.kind),
        draggable: mk.id === draggableId,
        title: mk.title,
        keyboard: true,
        zIndexOffset: mk.kind === 'destination' ? 1000 : mk.kind === 'agent' ? 900 : 0,
      });
      if (mk.title) lm.bindTooltip(mk.title, { direction: 'top', offset: [0, -18] });
      lm.on('dragend', () => {
        const p = lm.getLatLng();
        handlers.current.onMarkerDragEnd?.(mk.id, { latitude: p.lat, longitude: p.lng });
      });
      lm.addTo(layer);
    }
  }, [markers, draggableId]);

  // Arrival zone
  useEffect(() => {
    const layer = zoneLayer.current;
    if (!layer) return;
    layer.clearLayers();
    if (arrivalZone)
      L.circle([arrivalZone.center.latitude, arrivalZone.center.longitude], {
        radius: arrivalZone.radius,
        color: 'rgba(197,173,130,0.8)',
        weight: 1.5,
        fillColor: 'rgba(197,173,130,0.18)',
        fillOpacity: 1,
      }).addTo(layer);
  }, [arrivalZone]);

  // Route with progressive draw
  const routeKey = route?.length ? `${route.length}:${route[0].latitude}:${route[route.length - 1].longitude}` : '';
  useEffect(() => {
    const layer = routeLayer.current;
    if (!layer) return;
    layer.clearLayers();
    if (!route?.length) return;
    const pts = route.map((p) => L.latLng(p.latitude, p.longitude));
    const halo = L.polyline([], { color: 'rgba(36,59,83,0.16)', weight: 11, lineCap: 'round' }).addTo(layer);
    const line = L.polyline([], { color: ROUTE_COLOR, weight: 4.5, lineCap: 'round', lineJoin: 'round' }).addTo(layer);
    if (!animateRoute || reduced) {
      halo.setLatLngs(pts);
      line.setLatLngs(pts);
      return;
    }
    let i = 2;
    const step = Math.max(1, Math.ceil(pts.length / 45));
    const t = setInterval(() => {
      i = Math.min(pts.length, i + step);
      halo.setLatLngs(pts.slice(0, i));
      line.setLatLngs(pts.slice(0, i));
      if (i >= pts.length) clearInterval(t);
    }, 22);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeKey, reduced]);

  useEffect(() => {
    const t = setTimeout(fitAll, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeKey, (fitTo ?? []).length]);

  useEffect(() => {
    if (follow && map.current) map.current.panTo([follow.latitude, follow.longitude], { animate: !reduced, duration: 0.6 });
  }, [follow, reduced]);

  useImperativeHandle(ref, () => ({
    zoomIn: () => map.current?.zoomIn(),
    zoomOut: () => map.current?.zoomOut(),
    fitAll,
    animateTo: (c, zoom = 17) => map.current?.setView([c.latitude, c.longitude], zoom, { animate: !reduced }),
  }));

  return (
    <View style={[styles.wrap, style]}>
      <View ref={host} style={StyleSheet.absoluteFill} />
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: { overflow: 'hidden', backgroundColor: colors.backgroundAlt },
});
