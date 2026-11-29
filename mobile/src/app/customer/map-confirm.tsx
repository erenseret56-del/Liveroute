import { router } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DigipinCard, LandmarkMatches } from '@/components/cards/AddressCards';
import { AppText } from '@/components/common/AppText';
import { BottomSheet } from '@/components/common/BottomSheet';
import { Button, IconButton } from '@/components/common/Button';
import { Icon } from '@/components/common/Icon';
import { TextField } from '@/components/common/Inputs';
import { SectionHeader } from '@/components/common/Layout';
import { PressableScale } from '@/components/common/PressableScale';
import { Card, Notice, SourceBadge, Tag } from '@/components/common/Surfaces';
import { SuccessCheck } from '@/components/common/SuccessCheck';
import { LiveMap } from '@/components/maps/LiveMap';
import { MapControls } from '@/components/maps/MapControls';
import type { LiveMapHandle, MapMarker } from '@/components/maps/mapTypes';
import { colors, elevation, MAX_CONTENT_WIDTH, radius, spacing } from '@/constants/theme';
import { useApp } from '@/contexts/AppContext';
import { useData } from '@/contexts/DataContext';
import { useDraft } from '@/contexts/DraftContext';
import { useToast } from '@/contexts/ToastContext';
import { DEMO_AREA_CENTER, DEMO_HUB } from '@/data/demo';
import { useCurrentLocation } from '@/hooks/useCurrentLocation';
import { useRoute } from '@/hooks/useRoute';
import { describeError } from '@/services/api/client';
import { tryEncodeDigipin } from '@/services/digipin/digipin';
import { matchLandmarks, reverseGeocode, searchPlaces } from '@/services/maps/maps';
import type { LandmarkMatch, LatLng, PlaceResult, SavedAddress } from '@/types';
import { formatCoordinate, formatDistance, formatDuration } from '@/utils/format';
import { uid } from '@/utils/id';

type CenterSource = 'draft' | 'gps' | 'saved' | 'demo';

export default function MapConfirm() {
  const { height } = useWindowDimensions();
  const app = useApp();
  const data = useData();
  const toast = useToast();
  const { draft, patch, reset } = useDraft();
  const mapRef = useRef<LiveMapHandle>(null);
  const gps = useCurrentLocation(!draft.coordinate);
  const editing = draft.editingAddressId ? data.getAddress(draft.editingAddressId) : undefined;

  const [pin, setPin] = useState<LatLng | null>(draft.coordinate);
  const [centerSource, setCenterSource] = useState<CenterSource>(draft.coordinate ? 'draft' : 'gps');
  const [accuracy, setAccuracy] = useState<number | null>(draft.gpsAccuracyMeters);
  const [area, setArea] = useState(draft.areaLine);
  const [matches, setMatches] = useState<LandmarkMatch[]>(draft.matches);
  const [matching, setMatching] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PlaceResult[] | null>(null);
  const [searchErr, setSearchErr] = useState<string | null>(null);
  const [saved, setSaved] = useState<SavedAddress | null>(null);
  const [pinMoved, setPinMoved] = useState(false);

  // Decide the initial pin: draft → GPS → existing address → demo area (labelled).
  useEffect(() => {
    if (pin) return;
    if (gps.status === 'ready' && gps.coordinate) {
      setPin(gps.coordinate);
      setAccuracy(gps.accuracy);
      setCenterSource('gps');
    } else if (gps.status === 'denied' || gps.status === 'error' || gps.status === 'unavailable') {
      if (editing?.coordinate) {
        setPin(editing.coordinate);
        setCenterSource('saved');
      } else {
        setPin(DEMO_AREA_CENTER);
        setCenterSource('demo');
      }
    }
  }, [gps.status, gps.coordinate, gps.accuracy, pin, editing]);

  // Reverse geocode + landmark matching whenever the pin settles.
  const pinKey = pin ? `${pin.latitude.toFixed(5)},${pin.longitude.toFixed(5)}` : '';
  useEffect(() => {
    if (!pin) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      reverseGeocode(pin)
        .then((r) => !cancelled && r.place && !draft.areaLine && setArea([r.place.name, r.place.address].filter(Boolean).join(', ')))
        .catch(() => {});
      const landmarks = draft.structured?.landmarks ?? [];
      if (!landmarks.length) return;
      setMatching(true);
      try {
        const m = await matchLandmarks(landmarks, pin);
        if (!cancelled)
          setMatches((prev) => m.map((x) => prev.find((p) => p.landmark === x.landmark && p.status === 'confirmed') ?? x));
      } finally {
        if (!cancelled) setMatching(false);
      }
    }, 700);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pinKey]);

  const route = useRoute(DEMO_HUB.coordinate, pin);
  const digipin = tryEncodeDigipin(pin);

  const markers: MapMarker[] = useMemo(() => {
    const m: MapMarker[] = [];
    if (pin) m.push({ id: 'dest', coordinate: pin, kind: 'destination', title: 'Your doorstep' });
    m.push({ id: 'hub', coordinate: DEMO_HUB.coordinate, kind: 'pickup', title: DEMO_HUB.name });
    for (const x of matches) if (x.place && (x.status === 'matched' || x.status === 'confirmed')) m.push({ id: `lm-${x.landmark}`, coordinate: x.place.coordinate, kind: 'landmark', title: x.place.name });
    if (gps.coordinate && centerSource !== 'gps') m.push({ id: 'me', coordinate: gps.coordinate, kind: 'current', title: 'You are here' });
    return m;
  }, [pin, matches, gps.coordinate, centerSource]);

  const movePin = (c: LatLng) => {
    setPin(c);
    setPinMoved(true);
    setAccuracy(null);
  };

  const search = async () => {
    if (query.trim().length < 3) return setSearchErr('Type at least 3 characters.');
    setSearchErr(null);
    try {
      setResults(await searchPlaces(query.trim(), pin ?? undefined));
    } catch (e) {
      setSearchErr(describeError(e));
    }
  };

  const confirm = () => {
    if (!pin || !draft.structured) return;
    const now = new Date().toISOString();
    const label = draft.label.trim() || (draft.kind === 'home' ? 'Home' : draft.kind === 'work' ? 'Work' : 'Other');
    const address: SavedAddress = {
      id: editing?.id ?? uid('a-'),
      label,
      kind: draft.kind,
      areaLine: area.trim() || formatCoordinate(pin.latitude, pin.longitude),
      coordinate: pin,
      locationVerified: true,
      gpsAccuracyMeters: accuracy,
      structured: draft.structured,
      landmarkMatches: matches,
      digipin: digipin.code,
      isDefault: editing?.isDefault ?? data.addresses.length === 0,
      isDemo: false,
      version: editing?.version ?? 1,
      createdAt: editing?.createdAt ?? now,
      updatedAt: now,
    };
    data.saveAddress(address);
    patch({ coordinate: pin, matches, areaLine: address.areaLine });
    setSaved(address);
  };

  const mapH = Math.max(300, height * 0.46);
  const centerNotice: Record<CenterSource, { tone: 'info' | 'warning'; text: string }> = {
    draft: { tone: 'info', text: 'Pin placed from your search. Drag it to your exact gate.' },
    gps: { tone: 'info', text: `Pin placed at your GPS location${accuracy != null ? ` (±${Math.round(accuracy)} m)` : ''}. Drag it to your exact gate.` },
    saved: { tone: 'info', text: 'Showing your saved pin. Drag to adjust.' },
    demo: { tone: 'warning', text: 'GPS unavailable — the map shows a demo area in Bengaluru. Search or drag the pin to your real door.' },
  };

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ height: mapH }}>
        {pin ? (
          <LiveMap
            ref={mapRef}
            style={StyleSheet.absoluteFill}
            initialCenter={pin}
            initialZoom={16}
            markers={markers}
            route={route.route?.coordinates ?? null}
            fitTo={pin ? [pin] : []}
            draggableId="dest"
            onMarkerDragEnd={(_, c) => movePin(c)}
            onMapPress={movePin}
            showsUserLocation={gps.status === 'ready'}
          />
        ) : (
          <View style={[StyleSheet.absoluteFill, styles.center]}>
            <ActivityIndicator color={colors.navy} />
            <AppText variant="callout" color="textSecondary" style={{ marginTop: 8 }}>
              {gps.status === 'loading' ? 'Finding your location…' : 'Preparing map…'}
            </AppText>
          </View>
        )}
        <View style={styles.mapTop}>
          <IconButton icon="arrow-left" label="Go back" onPress={() => router.back()} />
          <View style={[{ flex: 1 }, elevation.soft]}>
            <TextField
              icon="search"
              value={query}
              onChangeText={(t) => {
                setQuery(t);
                if (!t) setResults(null);
              }}
              placeholder="Search location"
              onSubmitEditing={search}
              returnKeyType="search"
              accessibilityLabel="Search location on map"
            />
          </View>
        </View>
        {pin ? <MapControls mapRef={mapRef} style={{ top: 76 }} onLocate={gps.coordinate ? () => mapRef.current?.animateTo(gps.coordinate!) : gps.request} /> : null}
        {results || searchErr ? (
          <View style={[styles.results, elevation.raised]}>
            {searchErr ? (
              <AppText variant="callout" color="error" style={{ padding: spacing.md }}>
                {searchErr}
              </AppText>
            ) : results && results.length ? (
              <ScrollView style={{ maxHeight: 220 }} keyboardShouldPersistTaps="handled">
                {results.map((r) => (
                  <PressableScale
                    key={r.id}
                    style={styles.resultRow}
                    onPress={() => {
                      movePin(r.coordinate);
                      setArea([r.name, r.address].filter(Boolean).join(', '));
                      mapRef.current?.animateTo(r.coordinate);
                      setResults(null);
                      setQuery('');
                    }}
                  >
                    <Icon name="map-pin" size={14} color="blue" />
                    <View style={{ flex: 1 }}>
                      <AppText variant="callout" weight="medium" numberOfLines={1}>
                        {r.name}
                      </AppText>
                      <AppText variant="caption" color="textSecondary" numberOfLines={1}>
                        {r.address}
                      </AppText>
                    </View>
                  </PressableScale>
                ))}
              </ScrollView>
            ) : (
              <AppText variant="callout" color="textSecondary" style={{ padding: spacing.md }}>
                No results nearby.
              </AppText>
            )}
          </View>
        ) : null}
      </View>

      <ScrollView style={styles.panel} contentContainerStyle={styles.panelContent} keyboardShouldPersistTaps="handled">
        <View style={{ width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center', gap: spacing.md }}>
          <View>
            <AppText variant="overline" color="champagne">
              Map confirmation
            </AppText>
            <AppText variant="title" style={{ marginTop: 4 }}>
              Confirm your doorstep
            </AppText>
          </View>
          {pin ? <Notice tone={pinMoved ? 'success' : centerNotice[centerSource].tone} title={pinMoved ? 'Pin adjusted' : 'Place the pin on your door'} body={pinMoved ? 'Tap or drag again to fine-tune.' : centerNotice[centerSource].text} /> : null}
          {gps.status === 'denied' ? <Notice tone="warning" title="Location permission denied" body="Search for your area or drag the pin manually." action={<Button title="Try again" size="sm" variant="secondary" full={false} onPress={gps.request} />} /> : null}

          <TextField label="Area / locality" value={area} onChangeText={setArea} placeholder="e.g. Jayanagar 9th Block, Bengaluru" hint={pin ? formatCoordinate(pin.latitude, pin.longitude) : undefined} />

          <SectionHeader title="Landmarks on the map" />
          {matching ? (
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <ActivityIndicator color={colors.navy} size="small" />
              <AppText variant="callout" color="textSecondary">
                Searching nearby places…
              </AppText>
            </View>
          ) : (
            <LandmarkMatches
              matches={matches}
              onFocus={(p) => mapRef.current?.animateTo(p.coordinate)}
              onPick={(landmark, place) => {
                setMatches((ms) => ms.map((m) => (m.landmark === landmark ? { ...m, status: 'confirmed', place } : m)));
                mapRef.current?.animateTo(place.coordinate);
              }}
            />
          )}

          <SectionHeader title="Route preview" />
          <Card style={{ gap: spacing.xs }}>
            {route.loading ? (
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                <ActivityIndicator color={colors.navy} size="small" />
                <AppText variant="callout" color="textSecondary">
                  Calculating route…
                </AppText>
              </View>
            ) : route.route ? (
              <>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <AppText variant="subtitle">
                    {formatDistance(route.route.distanceMeters)} · {formatDuration(route.route.durationSeconds)}
                  </AppText>
                  <SourceBadge source={route.route.source} />
                </View>
                <AppText variant="caption" color="textSecondary">
                  From {DEMO_HUB.name} (demo pickup point) · {route.route.provider}
                </AppText>
              </>
            ) : (
              <View style={{ gap: spacing.xs }}>
                <AppText variant="callout" color="textSecondary">
                  Route unavailable{route.error ? `: ${route.error}` : ''}. No route is drawn rather than a guessed one.
                </AppText>
                <Button title="Retry route" icon="refresh-cw" size="sm" variant="secondary" full={false} onPress={route.retry} />
              </View>
            )}
          </Card>

          <DigipinCard code={digipin.code} error={digipin.error} accuracy={accuracy} verified={pinMoved || centerSource === 'gps' || centerSource === 'draft'} />

          <Button title="Confirm doorstep location" icon="check" onPress={confirm} disabled={!pin || !draft.structured} />
          {!draft.structured ? <Tag label="Capture your directions first" tone="warning" /> : null}
        </View>
      </ScrollView>

      <BottomSheet visible={!!saved} onClose={() => setSaved(null)} scroll={false}>
        <View style={{ alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md }}>
          <SuccessCheck />
          <AppText variant="title" align="center">
            Address saved
          </AppText>
          <AppText variant="body" color="textSecondary" align="center">
            {saved?.label} is ready. Every future delivery here starts from your own words{saved?.digipin ? ` and DIGIPIN ${saved.digipin}` : ''}.
          </AppText>
          <View style={{ alignSelf: 'stretch', gap: spacing.xs, marginTop: spacing.sm }}>
            <Button
              title="Place demo order to this address"
              icon="shopping-bag"
              onPress={() => {
                if (!saved) return;
                const d = data.createDelivery(saved.id, draft.language, app.customerProfile.name, app.customerProfile.phone);
                setSaved(null);
                reset();
                toast(`Demo order ${d.orderId} placed — open the agent app to deliver it`, 'success');
                router.dismissTo('/customer/home');
                router.push(`/customer/track/${d.id}`);
              }}
            />
            <Button
              title="Done"
              variant="secondary"
              onPress={() => {
                setSaved(null);
                reset();
                router.dismissTo('/customer/addresses');
              }}
            />
          </View>
        </View>
      </BottomSheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.backgroundAlt },
  mapTop: { position: 'absolute', top: spacing.sm, left: spacing.md, right: spacing.md, flexDirection: 'row', gap: spacing.xs, alignItems: 'center' },
  results: { position: 'absolute', top: 62, left: spacing.md + 52, right: spacing.md, backgroundColor: colors.white, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  resultRow: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border },
  panel: { flex: 1, marginTop: -radius.xl, backgroundColor: colors.background, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, borderTopWidth: 1, borderColor: colors.border },
  panelContent: { padding: spacing.lg, paddingBottom: spacing.xxxl },
});
