/**
 * Agent navigation: full-screen map with real route, next-turn banner, draggable
 * instruction sheet, customer's own doorstep directions, voice assistant, hands-free mode.
 */
import { router } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { Easing, runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DirectionsList, MANEUVER_ICON } from '@/components/cards/AddressCards';
import { FadeIn } from '@/components/common/Layout';
import { AppText } from '@/components/common/AppText';
import { Button, IconButton } from '@/components/common/Button';
import { Icon } from '@/components/common/Icon';
import { Chip, Segmented, Toggle } from '@/components/common/Inputs';
import { PressableScale } from '@/components/common/PressableScale';
import { DemoBadge, Notice, ProgressBar, SourceBadge, Tag } from '@/components/common/Surfaces';
import { LiveMap } from '@/components/maps/LiveMap';
import { MapControls } from '@/components/maps/MapControls';
import type { LiveMapHandle, MapMarker } from '@/components/maps/mapTypes';
import { colors, elevation, MAX_CONTENT_WIDTH, radius, spacing } from '@/constants/theme';
import { useApp } from '@/contexts/AppContext';
import { STATUS_ORDER, useData } from '@/contexts/DataContext';
import { directionsForOrder } from '@/services/memory/memory';
import { useToast } from '@/contexts/ToastContext';
import { useCurrentLocation } from '@/hooks/useCurrentLocation';
import { ARRIVAL_RADIUS_M, useRideTracker, type PositionMode } from '@/hooks/useRideTracker';
import { useRoute } from '@/hooks/useRoute';
import { useVoiceRecorder } from '@/hooks/useVoiceRecorder';
import { describeError } from '@/services/api/client';
import { answer, type AssistantReply } from '@/services/assistant/navAssistant';
import { speak, stopSpeaking } from '@/services/speech/tts';
import { transcribeAudio } from '@/services/speech/stt';
import { formatDistance, formatDuration } from '@/utils/format';

const QUESTIONS = ['Agla turn kidhar hai?', 'Kitna door hai?', 'Gate kaisa hai?', 'Landmark kya hai?'];

export function NavigationView({ deliveryId, embedded = false }: { deliveryId: string; embedded?: boolean }) {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const app = useApp();
  const data = useData();
  const toast = useToast();
  const d = data.getOrder(deliveryId);
  const memory = d ? data.memoryFor(d) : undefined;
  const directions = d ? directionsForOrder(d, memory) : null;
  const dest = d?.coordinate ?? null;
  const s = directions?.structured;
  const prefs = app.agentPrefs;

  const [mode, setMode] = useState<PositionMode>('simulated');
  const [running, setRunning] = useState(false);
  const [handsFree, setHandsFree] = useState(prefs.handsFreeDefault);
  const [safetyDismissed, setSafetyDismissed] = useState(false);
  const [reply, setReply] = useState<AssistantReply | null>(null);
  const [asking, setAsking] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const mapRef = useRef<LiveMapHandle>(null);
  const gpsStart = useCurrentLocation(mode === 'gps');
  const start = mode === 'simulated' ? d?.pickup.coordinate ?? null : gpsStart.coordinate;
  const route = useRoute(start, dest);
  const ride = useRideTracker(route.route, dest, mode, running, prefs.simulationSpeedKmh);
  const rec = useVoiceRecorder();
  const arrivalOpened = useRef(false);
  const lastAnnounced = useRef<string>('');
  const lastSync = useRef(0);

  const phase: 'road' | 'last-mile' | 'arrived' = ride.arrived ? 'arrived' : (ride.remainingMeters ?? Infinity) <= ARRIVAL_RADIUS_M + 50 ? 'last-mile' : 'road';
  const steps = s?.directions ?? [];

  // Mark picked up when navigation starts from an assigned order.
  useEffect(() => {
    if (d && STATUS_ORDER.indexOf(d.status) < STATUS_ORDER.indexOf('picked_up')) {
      data.setDeliveryStatus(d.id, 'picked_up');
      toast('Order marked as picked up', 'info');
    }
    return () => stopSpeaking();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deliveryId]);

  // Sync position/ETA to the shared delivery record (throttled) so the customer can track.
  useEffect(() => {
    if (!d || !ride.position || d.status === 'delivered') return;
    const now = Date.now();
    if (now - lastSync.current < 1500 && !ride.withinArrival) return;
    lastSync.current = now;
    data.updateDelivery(d.id, {
      agentPosition: ride.position,
      remainingMeters: ride.remainingMeters,
      etaMinutes: ride.remainingSeconds != null ? Math.ceil(ride.remainingSeconds / 60) : null,
    });
    if ((running || mode === 'gps') && STATUS_ORDER.indexOf(d.status) < STATUS_ORDER.indexOf('approaching')) data.setDeliveryStatus(d.id, 'approaching');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ride.position, ride.remainingMeters]);

  // Arrival zone.
  useEffect(() => {
    if (!d || !ride.withinArrival || arrivalOpened.current || d.status === 'delivered') return;
    arrivalOpened.current = true;
    data.setDeliveryStatus(d.id, 'near');
    if (prefs.voiceGuidance) {
      const clue = s?.gateDescription ?? s?.visualClues[0];
      speak(
        app.agentLanguage === 'hi' ? `आप लगभग पहुँच गए हैं।${clue ? ` पहचान: ${clue}।` : ''}` : `You're almost there.${clue ? ` Look for the ${clue.toLowerCase()}.` : ''}`,
        { language: app.agentLanguage === 'hi' ? 'hi' : 'en', rate: prefs.speechRate },
      );
    }
    if (prefs.autoArrivalMode) {
      setRunning(false);
      router.push(`/agent/arrival/${d.id}`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ride.withinArrival]);

  // Customer-direction step follows progress inside the last stretch.
  useEffect(() => {
    if (phase === 'road' || !steps.length) return;
    const rem = ride.remainingMeters ?? 0;
    const frac = 1 - Math.min(1, rem / (ARRIVAL_RADIUS_M + 50));
    setStepIndex(Math.min(steps.length - 1, Math.floor(frac * steps.length)));
  }, [phase, ride.remainingMeters, steps.length]);

  const ctx = {
    phase,
    nextRoadStep: ride.nextStep,
    metersToNextStep: ride.metersToNextStep,
    remainingMeters: ride.remainingMeters,
    remainingSeconds: ride.remainingSeconds,
    customerSteps: steps,
    customerStepIndex: stepIndex,
    landmark: s?.landmarks[0] ?? null,
    visualClues: s?.visualClues ?? [],
    gateDescription: s?.gateDescription ?? null,
    floor: s?.floor ?? null,
  };

  const ask = (q: string) => {
    const r = answer(q, ctx, app.agentLanguage, reply);
    setReply(r);
    if (prefs.voiceGuidance || handsFree) speak(r.text, { language: r.language, rate: prefs.speechRate });
  };

  // Hands-free: announce each new maneuver once when it's close.
  useEffect(() => {
    if (!handsFree || !ride.nextStep) return;
    const key = phase === 'road' ? `${ride.stepIndex}` : `c${stepIndex}`;
    const near = phase !== 'road' || (ride.metersToNextStep ?? Infinity) < 160;
    if (near && lastAnnounced.current !== key) {
      lastAnnounced.current = key;
      ask('agla turn');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handsFree, ride.stepIndex, stepIndex, phase, ride.metersToNextStep]);

  const onMic = async () => {
    if (!app.services.stt) {
      toast('Voice questions need speech-to-text — tap a question below', 'warning');
      return;
    }
    if (rec.phase === 'recording') {
      const uri = await rec.stop();
      if (!uri) return;
      setAsking(true);
      try {
        const t = await transcribeAudio(uri, app.agentLanguage, app.services.stt);
        ask(t.transcript);
      } catch (e) {
        toast(describeError(e), 'error');
      } finally {
        setAsking(false);
        rec.reset();
      }
    } else {
      stopSpeaking();
      rec.start();
    }
  };

  // ---- Bottom sheet (drag between collapsed and expanded) ----
  const collapsed = 250 + insets.bottom;
  const expanded = Math.min(height * 0.78, height - 160);
  const sheetH = useSharedValue(collapsed);
  const startH = useSharedValue(collapsed);
  const [isExpanded, setIsExpanded] = useState(false);
  const snap = (open: boolean) => {
    sheetH.value = reduced ? (open ? expanded : collapsed) : withTiming(open ? expanded : collapsed, { duration: 320, easing: Easing.out(Easing.cubic) });
    setIsExpanded(open);
  };
  const pan = Gesture.Pan()
    .onBegin(() => {
      startH.value = sheetH.value;
    })
    .onUpdate((e) => {
      sheetH.value = Math.max(collapsed, Math.min(expanded, startH.value - e.translationY));
    })
    .onEnd((e) => {
      const open = e.velocityY < -500 || (e.velocityY < 500 && sheetH.value > (collapsed + expanded) / 2);
      runOnJS(snap)(open);
    });
  const sheetStyle = useAnimatedStyle(() => ({ height: sheetH.value }));

  const markers = useMemo<MapMarker[]>(() => {
    const m: MapMarker[] = [];
    if (dest) m.push({ id: 'dest', coordinate: dest, kind: 'destination', title: address?.label });
    if (ride.position) m.push({ id: 'agent', coordinate: ride.position, kind: 'agent', title: 'You' });
    for (const lm of address?.landmarkMatches ?? []) if (lm.place && (lm.status === 'matched' || lm.status === 'confirmed')) m.push({ id: `lm-${lm.landmark}`, coordinate: lm.place.coordinate, kind: 'landmark', title: lm.landmark });
    if (d?.customerSharingLocation && d.customerLocation) m.push({ id: 'cust', coordinate: d.customerLocation, kind: 'customer', title: 'Customer (shared)' });
    return m;
  }, [dest, ride.position, address, d]);

  if (!d || !address || !s) return null;

  const turn = phase === 'road' ? ride.nextStep : steps[stepIndex] ? { instruction: steps[stepIndex].instruction, maneuver: steps[stepIndex].maneuver ?? 'other' } : null;
  const moving = running || mode === 'gps';

  return (
    <View style={{ flex: 1, backgroundColor: colors.backgroundAlt }}>
      {dest ? (
        <LiveMap
          ref={mapRef}
          style={StyleSheet.absoluteFill}
          initialCenter={start ?? dest}
          initialZoom={15}
          markers={markers}
          route={route.route?.coordinates ?? null}
          arrivalZone={{ center: dest, radius: ARRIVAL_RADIUS_M }}
          follow={running ? ride.position : null}
          bottomInset={collapsed}
          showsUserLocation={mode === 'gps'}
        />
      ) : null}

      {/* Top: next turn */}
      <View style={[styles.top, { paddingTop: insets.top + spacing.xs }]} pointerEvents="box-none">
        <View style={styles.topRow}>
          {!embedded ? <IconButton icon="arrow-left" label="Exit navigation" onPress={() => router.back()} /> : null}
          <View style={[styles.turn, elevation.raised]} accessibilityLiveRegion="polite">
            <View style={styles.turnIcon}>
              <Icon name={turn ? MANEUVER_ICON[turn.maneuver] : 'navigation'} size={26} color="navy" />
            </View>
            <View style={{ flex: 1 }}>
              <AppText variant="headline" color="white" style={{ fontSize: 22 }}>
                {phase === 'road' ? formatDistance(ride.metersToNextStep) : phase === 'arrived' ? 'Arrived' : 'Doorstep'}
              </AppText>
              <AppText variant="callout" color="silver" numberOfLines={2}>
                {route.loading ? 'Calculating route…' : turn?.instruction ?? (dest ? 'Start the ride to begin guidance' : 'Location not confirmed')}
              </AppText>
            </View>
          </View>
        </View>
        {moving && !safetyDismissed ? (
          <FadeIn duration={300} style={[styles.safety, elevation.soft]}>
            <Icon name="shield" size={16} color="warning" />
            <AppText variant="caption" style={{ flex: 1 }}>
              Don’t touch the phone while riding. Use hands-free voice or pull over safely.
            </AppText>
            <PressableScale onPress={() => setSafetyDismissed(true)} hitSlop={8} accessibilityLabel="Dismiss safety reminder">
              <Icon name="x" size={16} color="textSecondary" />
            </PressableScale>
          </FadeIn>
        ) : null}
      </View>

      {dest ? <MapControls mapRef={mapRef} style={{ top: insets.top + 150 }} onLocate={ride.position ? () => mapRef.current?.animateTo(ride.position!) : undefined} /> : null}

      {/* Bottom sheet */}
      <Animated.View style={[styles.sheet, elevation.raised, sheetStyle]}>
        <GestureDetector gesture={pan}>
          <PressableScale onPress={() => snap(!isExpanded)} scaleTo={1} accessibilityLabel={isExpanded ? 'Collapse panel' : 'Expand panel'} style={{ paddingTop: 10, paddingBottom: 6 }}>
            <View style={styles.grabber} />
          </PressableScale>
        </GestureDetector>
        <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: insets.bottom + spacing.xl, gap: spacing.md }} showsVerticalScrollIndicator={false}>
          <View style={{ width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center', gap: spacing.md }}>
            {/* Summary */}
            <View style={styles.between}>
              <View>
                <AppText variant="title">{route.route ? formatDistance(ride.remainingMeters) : '—'}</AppText>
                <AppText variant="caption" color="textSecondary">
                  {route.route ? `${formatDuration(ride.remainingSeconds)} · ${d.customerName}` : route.error ? 'Route unavailable' : 'Loading route…'}
                </AppText>
              </View>
              <View style={{ flexDirection: 'row', gap: spacing.xs, alignItems: 'center' }}>
                {mode === 'simulated' ? (
                  <Button
                    title={running ? 'Pause' : ride.progress > 0 ? 'Resume' : 'Start ride'}
                    icon={running ? 'pause' : 'play'}
                    size="sm"
                    full={false}
                    disabled={!route.route}
                    onPress={() => setRunning(!running)}
                  />
                ) : (
                  <Tag label={ride.gpsStatus === 'ready' ? 'Live GPS' : ride.gpsStatus === 'denied' ? 'GPS denied' : 'Waiting for GPS'} tone={ride.gpsStatus === 'ready' ? 'success' : 'warning'} icon="crosshair" />
                )}
              </View>
            </View>
            <ProgressBar progress={ride.progress} tone="champagne" height={4} />
            {route.error ? (
              <Notice tone="error" title="Route unavailable" body={`${route.error}. No route is drawn rather than a guessed one — follow the customer’s directions below.`} action={<Button title="Retry" size="sm" variant="secondary" full={false} onPress={route.retry} />} />
            ) : null}
            {!dest ? <Notice tone="warning" title="Doorstep not confirmed on map" body="Navigate to the area, then follow the customer’s spoken directions." /> : null}

            {/* Voice assistant */}
            <View style={styles.assistant}>
              <View style={styles.between}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Icon name="headphones" size={16} color="navy" />
                  <AppText variant="bodyMedium">Hands-free</AppText>
                </View>
                <Toggle value={handsFree} onChange={setHandsFree} label="Hands-free mode" />
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                <PressableScale
                  onPress={onMic}
                  haptic
                  accessibilityLabel={rec.phase === 'recording' ? 'Stop and ask' : 'Ask the assistant by voice'}
                  style={[styles.mic, rec.phase === 'recording' && { backgroundColor: colors.error }]}
                >
                  {asking ? <ActivityIndicator color={colors.white} /> : <Icon name={rec.phase === 'recording' ? 'square' : 'mic'} size={22} color="white" />}
                </PressableScale>
                <View style={{ flex: 1 }}>
                  {reply ? (
                    <FadeIn key={reply.text} duration={250} offset={6}>
                      <AppText variant="bodyMedium">{reply.text}</AppText>
                    </FadeIn>
                  ) : (
                    <AppText variant="callout" color="textSecondary">
                      {app.services.stt ? 'Tap the mic and ask “Agla turn kidhar hai?”' : 'Tap a question — answers come from the route and the customer’s directions.'}
                    </AppText>
                  )}
                </View>
                {reply ? <IconButton icon="volume-2" label="Repeat answer" size={36} variant="soft" onPress={() => speak(reply.text, { language: reply.language, rate: prefs.speechRate })} /> : null}
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {QUESTIONS.map((q) => (
                  <Chip key={q} label={q} icon="message-circle" onPress={() => ask(q)} />
                ))}
              </ScrollView>
            </View>

            {/* Customer directions */}
            <View style={styles.between}>
              <AppText variant="overline" color="textSecondary">
                Customer’s directions
              </AppText>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <SourceBadge source={s.source} />
                {address.version > 1 ? <Tag label="Agent-updated" tone="success" icon="refresh-cw" /> : null}
              </View>
            </View>
            {s.landmarks[0] ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Icon name="star" size={15} color="champagne" />
                <AppText variant="bodyMedium">Start at {s.landmarks[0]}</AppText>
              </View>
            ) : null}
            <DirectionsList steps={steps} activeIndex={phase === 'road' ? undefined : stepIndex} />
            <View style={{ flexDirection: 'row', gap: spacing.xs }}>
              <Button title="Previous" icon="chevron-left" size="sm" variant="secondary" style={{ flex: 1 }} disabled={stepIndex === 0} onPress={() => setStepIndex(Math.max(0, stepIndex - 1))} />
              <Button title="Next step" iconRight="chevron-right" size="sm" variant="secondary" style={{ flex: 1 }} disabled={stepIndex >= steps.length - 1} onPress={() => setStepIndex(Math.min(steps.length - 1, stepIndex + 1))} />
            </View>
            <Button
              title="Play directions"
              icon="volume-2"
              variant="soft"
              onPress={() => {
                const r = answer('saare directions', ctx, app.agentLanguage);
                setReply(r);
                speak(r.text, { language: r.language, rate: prefs.speechRate });
              }}
            />

            {s.visualClues.length || s.gateDescription ? (
              <View style={styles.clue}>
                <Icon name="eye" size={18} color="warning" />
                <View style={{ flex: 1 }}>
                  <AppText variant="overline" color="warning">
                    Doorstep clue
                  </AppText>
                  <AppText variant="subtitle">{s.gateDescription ?? s.visualClues.join(' · ')}</AppText>
                </View>
              </View>
            ) : null}

            <View style={{ gap: 2 }}>
              <AppText variant="overline" color="textSecondary">
                Address
              </AppText>
              <AppText variant="bodyMedium">{address.areaLine}</AppText>
              <AppText variant="caption" color="textSecondary">
                Floor {s.floor ?? '—'} · House {s.houseNumber ?? '—'}
                {address.digipin ? ` · DIGIPIN ${address.digipin}` : ''}
              </AppText>
            </View>

            <View style={{ gap: spacing.xs }}>
              <AppText variant="overline" color="textSecondary">
                Position source
              </AppText>
              <Segmented
                options={[
                  { value: 'simulated', label: 'Demo ride' },
                  { value: 'gps', label: 'Live GPS' },
                ]}
                value={mode}
                onChange={(m) => {
                  setRunning(false);
                  setMode(m);
                }}
              />
              {mode === 'simulated' ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <DemoBadge />
                  <AppText variant="caption" color="textSecondary" style={{ flex: 1 }}>
                    Simulated rider moving along the real route from {d.pickup.name}.
                  </AppText>
                </View>
              ) : null}
              {mode === 'simulated' && route.route ? (
                <Button title="Skip to arrival zone" icon="fast-forward" size="sm" variant="ghost" full={false} onPress={() => ride.jumpTo(Math.max(0, 1 - (ARRIVAL_RADIUS_M + 120) / Math.max(1, ride.totalMeters)))} />
              ) : null}
            </View>

            <View style={{ flexDirection: 'row', gap: spacing.xs }}>
              <Button title="Arrival mode" icon="map-pin" variant="secondary" style={{ flex: 1 }} onPress={() => router.push(`/agent/arrival/${d.id}`)} />
              <Button title="Call" icon="phone" variant="secondary" style={{ flex: 1 }} onPress={() => Linking.openURL(`tel:${d.customerPhone.replace(/\s/g, '')}`)} />
            </View>
            <Button title="Delivery details" icon="file-text" variant="ghost" onPress={() => router.push(`/agent/delivery/${d.id}`)} />
          </View>
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { position: 'absolute', left: 0, right: 0, paddingHorizontal: spacing.md, gap: spacing.xs },
  topRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs, width: '100%', maxWidth: MAX_CONTENT_WIDTH + 60, alignSelf: 'center' },
  turn: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.navy, borderRadius: radius.lg, padding: spacing.md },
  turnIcon: { width: 48, height: 48, borderRadius: 14, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  safety: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, backgroundColor: colors.warningSoft, borderRadius: radius.md, padding: spacing.sm, width: '100%', maxWidth: MAX_CONTENT_WIDTH + 60, alignSelf: 'center' },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: colors.background, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  grabber: { width: 40, height: 4, borderRadius: 2, backgroundColor: colors.silver, alignSelf: 'center' },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  assistant: { gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border },
  mic: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.navy, alignItems: 'center', justifyContent: 'center' },
  clue: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.champagneSoft, borderWidth: 1, borderColor: '#E9DFCB' },
});
