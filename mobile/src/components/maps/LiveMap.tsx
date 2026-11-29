/**
 * Native map (iOS: Apple Maps, Android: Google Maps) via react-native-maps.
 * The web build uses LiveMap.web.tsx (Leaflet) with the same props.
 */
import React, { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import MapView, { Circle, Marker, Polyline } from 'react-native-maps';
import { useReducedMotion } from 'react-native-reanimated';

import { MapPin } from '@/components/maps/MapPin';
import { ROUTE_COLOR, type LiveMapHandle, type LiveMapProps } from '@/components/maps/mapTypes';
import { colors } from '@/constants/theme';

/** Muted ivory map style for Google Maps (Android). */
const MAP_STYLE = [
  { elementType: 'geometry', stylers: [{ color: '#f4f2ec' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#6f7780' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#faf9f6' }] },
  { featureType: 'poi', elementType: 'geometry', stylers: [{ color: '#ebe8df' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#e3e9df' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#ffffff' }] },
  { featureType: 'road.arterial', elementType: 'geometry', stylers: [{ color: '#fbfaf7' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#e9e4d6' }] },
  { featureType: 'transit', stylers: [{ visibility: 'simplified' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#dce7ef' }] },
];

const zoomToDelta = (z: number) => 360 / Math.pow(2, z);

export const LiveMap = forwardRef<LiveMapHandle, LiveMapProps>(function LiveMap(
  { style, markers, route, animateRoute = true, fitTo, initialCenter, initialZoom = 15, arrivalZone, draggableId, onMarkerDragEnd, onMapPress, showsUserLocation, follow, bottomInset = 0 },
  ref,
) {
  const map = useRef<MapView>(null);
  const reduced = useReducedMotion();
  const [visible, setVisible] = useState(route?.length ?? 0);
  const routeKey = route?.length ? `${route.length}:${route[0].latitude}:${route[route.length - 1].longitude}` : '';
  const edge = useMemo(() => ({ top: 80, right: 50, bottom: 80 + bottomInset, left: 50 }), [bottomInset]);

  // Progressive polyline reveal.
  useEffect(() => {
    if (!route?.length) return setVisible(0);
    if (!animateRoute || reduced) return setVisible(route.length);
    let i = 2;
    setVisible(2);
    const step = Math.max(1, Math.ceil(route.length / 40));
    const t = setInterval(() => {
      i = Math.min(route.length, i + step);
      setVisible(i);
      if (i >= route.length) clearInterval(t);
    }, 25);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeKey, reduced]);

  const fitAll = () => {
    const pts = [...(fitTo ?? []), ...markers.map((m) => m.coordinate), ...(route ?? [])];
    if (pts.length > 1) map.current?.fitToCoordinates(pts, { edgePadding: edge, animated: !reduced });
    else if (pts.length === 1) map.current?.animateToRegion({ ...pts[0], latitudeDelta: zoomToDelta(16), longitudeDelta: zoomToDelta(16) }, 400);
  };

  useEffect(() => {
    const t = setTimeout(fitAll, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeKey, (fitTo ?? []).length]);

  useEffect(() => {
    if (follow) map.current?.animateCamera({ center: follow }, { duration: reduced ? 0 : 600 });
  }, [follow, reduced]);

  useImperativeHandle(ref, () => ({
    zoomIn: async () => {
      const cam = await map.current?.getCamera();
      if (cam) map.current?.animateCamera({ zoom: (cam.zoom ?? 15) + 1, altitude: cam.altitude ? cam.altitude / 2 : undefined }, { duration: 250 });
    },
    zoomOut: async () => {
      const cam = await map.current?.getCamera();
      if (cam) map.current?.animateCamera({ zoom: (cam.zoom ?? 15) - 1, altitude: cam.altitude ? cam.altitude * 2 : undefined }, { duration: 250 });
    },
    fitAll,
    animateTo: (c, zoom = 17) => map.current?.animateToRegion({ ...c, latitudeDelta: zoomToDelta(zoom), longitudeDelta: zoomToDelta(zoom) }, reduced ? 0 : 450),
  }));

  return (
    <View style={[styles.wrap, style]}>
      <MapView
        ref={map}
        style={StyleSheet.absoluteFill}
        initialRegion={{ ...initialCenter, latitudeDelta: zoomToDelta(initialZoom), longitudeDelta: zoomToDelta(initialZoom) }}
        customMapStyle={Platform.OS === 'android' ? MAP_STYLE : undefined}
        mapType={Platform.OS === 'ios' ? 'mutedStandard' : 'standard'}
        userInterfaceStyle="light"
        showsUserLocation={showsUserLocation}
        showsMyLocationButton={false}
        showsPointsOfInterests
        toolbarEnabled={false}
        showsCompass={false}
        onPress={(e) => onMapPress?.(e.nativeEvent.coordinate)}
      >
        {arrivalZone ? (
          <Circle center={arrivalZone.center} radius={arrivalZone.radius} fillColor="rgba(197,173,130,0.16)" strokeColor="rgba(197,173,130,0.7)" strokeWidth={1.5} />
        ) : null}
        {route && visible > 1 ? (
          <>
            <Polyline coordinates={route.slice(0, visible)} strokeColor="rgba(36,59,83,0.18)" strokeWidth={10} />
            <Polyline coordinates={route.slice(0, visible)} strokeColor={ROUTE_COLOR} strokeWidth={4.5} lineCap="round" lineJoin="round" />
          </>
        ) : null}
        {markers.map((m) => (
          <Marker
            key={m.id}
            coordinate={m.coordinate}
            title={m.title}
            anchor={{ x: 0.5, y: m.kind === 'destination' ? 1 : 0.5 }}
            draggable={m.id === draggableId}
            onDragEnd={(e) => onMarkerDragEnd?.(m.id, e.nativeEvent.coordinate)}
            tracksViewChanges={false}
          >
            <MapPin kind={m.kind} />
          </Marker>
        ))}
      </MapView>
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: { overflow: 'hidden', backgroundColor: colors.backgroundAlt },
});
