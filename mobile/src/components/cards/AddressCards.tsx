import * as Clipboard from 'expo-clipboard';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { Button, IconButton } from '@/components/common/Button';
import { Icon, type IconName } from '@/components/common/Icon';
import { FadeIn } from '@/components/common/Layout';
import { PressableScale } from '@/components/common/PressableScale';
import { Card, DemoBadge, IconTile, Tag } from '@/components/common/Surfaces';
import { colors, radius, spacing, typography } from '@/constants/theme';
import { useToast } from '@/contexts/ToastContext';
import type { DirectionStep, LandmarkMatch, Maneuver, PlaceResult, SavedAddress } from '@/types';
import { formatCoordinate, formatDistance } from '@/utils/format';

export const MANEUVER_ICON: Record<Maneuver, IconName> = {
  left: 'corner-up-left',
  right: 'corner-up-right',
  straight: 'arrow-up',
  uturn: 'rotate-ccw',
  arrive: 'flag',
  other: 'navigation-2',
};

const KIND_ICON: Record<SavedAddress['kind'], IconName> = { home: 'home', work: 'briefcase', other: 'map-pin' };

export function AddressSummaryCard({ address, onPress, compact }: { address: SavedAddress; onPress?: () => void; compact?: boolean }) {
  const s = address.structured;
  return (
    <Card onPress={onPress} accessibilityLabel={`${address.label} address`}>
      <View style={styles.row}>
        <IconTile icon={KIND_ICON[address.kind]} tone={address.isDefault ? 'navy' : 'soft'} size={42} />
        <View style={{ flex: 1, gap: 2 }}>
          <View style={[styles.row, { gap: 6 }]}>
            <AppText variant="subtitle">{address.label}</AppText>
            {address.isDefault ? <Tag label="Default" tone="champagne" /> : null}
            {address.isDemo ? <DemoBadge /> : null}
            {address.version > 1 ? <Tag label={`Updated by agent ×${address.version - 1}`} tone="success" icon="refresh-cw" /> : null}
          </View>
          <AppText variant="callout" color="textSecondary" numberOfLines={1}>
            {s.landmarks[0] ? `Near ${s.landmarks[0]}` : 'No landmark'} · {address.areaLine || 'Area not set'}
          </AppText>
        </View>
        {onPress ? <Icon name="chevron-right" size={18} color="textTertiary" /> : null}
      </View>
      {!compact ? (
        <View style={{ marginTop: spacing.sm, gap: 6 }}>
          {s.directions.slice(0, 3).map((d) => (
            <View key={d.step} style={[styles.row, { gap: 8 }]}>
              <Icon name={MANEUVER_ICON[d.maneuver ?? 'other']} size={14} color="blue" />
              <AppText variant="callout" numberOfLines={1} style={{ flex: 1 }}>
                {d.instruction}
              </AppText>
            </View>
          ))}
          {s.visualClues.length ? (
            <View style={styles.wrap}>
              {s.visualClues.map((c) => (
                <Tag key={c} label={c} tone="champagne" icon="eye" />
              ))}
            </View>
          ) : null}
        </View>
      ) : null}
    </Card>
  );
}

export function DirectionsList({ steps, activeIndex, showOriginal = true, dense }: { steps: DirectionStep[]; activeIndex?: number; showOriginal?: boolean; dense?: boolean }) {
  if (!steps.length)
    return (
      <AppText variant="callout" color="textSecondary">
        No step-by-step directions yet.
      </AppText>
    );
  return (
    <View style={{ gap: dense ? 6 : 10 }}>
      {steps.map((d, i) => {
        const active = activeIndex === i;
        return (
          <View key={`${d.step}-${d.instruction}`} style={[styles.step, active && { backgroundColor: colors.softBlue, borderColor: colors.softBlue }]}>
            <View style={[styles.stepNum, active && { backgroundColor: colors.navy }]}>
              <Icon name={MANEUVER_ICON[d.maneuver ?? 'other']} size={15} color={active ? 'white' : 'navy'} />
            </View>
            <View style={{ flex: 1 }}>
              <AppText variant="bodyMedium">{d.instruction}</AppText>
              {showOriginal && d.original ? (
                <AppText variant="caption" color="textSecondary">
                  “{d.original}”
                </AppText>
              ) : null}
            </View>
            <AppText variant="caption" color="textTertiary">
              {d.step || i + 1}
            </AppText>
          </View>
        );
      })}
    </View>
  );
}

export function DigipinCard({ code, error, accuracy, verified, onSave }: { code: string | null; error: string | null; accuracy: number | null; verified: boolean; onSave?: () => void }) {
  const toast = useToast();
  return (
    <Card tone="white" style={{ gap: spacing.sm }}>
      <View style={styles.row}>
        <IconTile icon="hash" tone="champagne" size={36} />
        <View style={{ flex: 1 }}>
          <AppText variant="subtitle">DIGIPIN</AppText>
          <AppText variant="caption" color="textSecondary">
            India Post digital address · ~4 m grid cell
          </AppText>
        </View>
        {code ? (
          <IconButton
            icon="copy"
            label="Copy DIGIPIN"
            size={38}
            onPress={async () => {
              await Clipboard.setStringAsync(code);
              toast('DIGIPIN copied', 'success');
            }}
          />
        ) : null}
      </View>
      {code ? (
        <FadeIn offset={0} style={styles.pin}>
          <AppText style={[typography.mono, { fontSize: 22, color: colors.navy, letterSpacing: 3 }]} selectable accessibilityLabel={`DIGIPIN ${code.split('').join(' ')}`}>
            {code}
          </AppText>
        </FadeIn>
      ) : (
        <AppText variant="callout" color="textSecondary">
          {error ?? 'Not generated yet.'}
        </AppText>
      )}
      <AppText variant="caption" color="textSecondary">
        {verified ? 'Generated from your confirmed doorstep pin. ' : 'Generated from an unconfirmed pin. '}
        DIGIPIN is computed from GPS coordinates with India Post’s official algorithm, so it is only as precise as the location fix
        {accuracy != null ? ` (current accuracy ±${Math.round(accuracy)} m)` : ''}. Adjust the pin to your exact gate for best results.
      </AppText>
      {onSave && code ? <Button title="Save DIGIPIN with address" variant="secondary" size="sm" icon="save" onPress={onSave} /> : null}
    </Card>
  );
}

export function CoordinatesLine({ address }: { address: SavedAddress }) {
  if (!address.coordinate)
    return (
      <AppText variant="caption" color="textSecondary">
        Location not confirmed
      </AppText>
    );
  return (
    <AppText variant="caption" color="textSecondary">
      {formatCoordinate(address.coordinate.latitude, address.coordinate.longitude)}
      {address.gpsAccuracyMeters != null ? ` · ±${Math.round(address.gpsAccuracyMeters)} m` : ''}
    </AppText>
  );
}

/** Honest landmark matching results with manual confirmation for anything unclear. */
export function LandmarkMatches({ matches, onPick, onFocus }: { matches: LandmarkMatch[]; onPick?: (landmark: string, place: PlaceResult) => void; onFocus?: (p: PlaceResult) => void }) {
  if (!matches.length)
    return (
      <AppText variant="callout" color="textSecondary">
        No landmarks to match.
      </AppText>
    );
  return (
    <View style={{ gap: spacing.sm }}>
      {matches.map((m) => {
        const tone = m.status === 'matched' || m.status === 'confirmed' ? 'success' : m.status === 'ambiguous' ? 'warning' : m.status === 'demo' ? 'warning' : 'error';
        const label = { matched: 'Found nearby', confirmed: 'Confirmed by you', ambiguous: 'Several matches — pick one', unresolved: 'Not found — confirm on map', demo: 'Demo data' }[m.status];
        return (
          <View key={m.landmark} style={styles.match}>
            <View style={[styles.row, { justifyContent: 'space-between' }]}>
              <AppText variant="bodyMedium" style={{ flex: 1 }}>
                {m.landmark}
              </AppText>
              <Tag label={label} tone={tone} />
            </View>
            {m.place ? (
              <PressableScale onPress={() => onFocus?.(m.place!)} accessibilityLabel={`Show ${m.place.name} on map`}>
                <AppText variant="callout" color="blue">
                  {m.place.name}
                  {m.place.distanceMeters != null ? ` · ${formatDistance(m.place.distanceMeters)} from pin` : ''}
                </AppText>
              </PressableScale>
            ) : null}
            {m.status === 'ambiguous' && m.candidates?.length ? (
              <View style={{ gap: 6, marginTop: 4 }}>
                {m.candidates.map((c) => (
                  <PressableScale key={c.id} onPress={() => onPick?.(m.landmark, c)} style={styles.candidate} accessibilityLabel={`Choose ${c.name}`}>
                    <Icon name="map-pin" size={14} color="blue" />
                    <View style={{ flex: 1 }}>
                      <AppText variant="callout" weight="medium">
                        {c.name}
                      </AppText>
                      <AppText variant="caption" color="textSecondary" numberOfLines={1}>
                        {[c.address, c.distanceMeters != null ? formatDistance(c.distanceMeters) : null].filter(Boolean).join(' · ')}
                      </AppText>
                    </View>
                  </PressableScale>
                ))}
              </View>
            ) : null}
            {m.status === 'unresolved' ? (
              <AppText variant="caption" color="textSecondary">
                We couldn’t find this landmark on the map. Drag the pin to your door — the agent will still see the landmark in your words.
              </AppText>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  step: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white },
  stepNum: { width: 32, height: 32, borderRadius: 10, backgroundColor: colors.backgroundAlt, alignItems: 'center', justifyContent: 'center' },
  pin: { paddingVertical: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border, alignItems: 'center' },
  match: { gap: 4, padding: spacing.sm, borderRadius: radius.md, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border },
  candidate: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 12, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border },
});
