import React from 'react';
import { StyleSheet, View } from 'react-native';

import { IconButton } from '@/components/common/Button';
import type { LiveMapHandle } from '@/components/maps/mapTypes';
import { colors, elevation, spacing } from '@/constants/theme';

export function MapControls({ mapRef, onLocate, style }: { mapRef: React.RefObject<LiveMapHandle | null>; onLocate?: () => void; style?: object }) {
  return (
    <View style={[styles.wrap, elevation.soft, style]}>
      <IconButton icon="plus" label="Zoom in" variant="plain" onPress={() => mapRef.current?.zoomIn()} size={40} />
      <View style={styles.sep} />
      <IconButton icon="minus" label="Zoom out" variant="plain" onPress={() => mapRef.current?.zoomOut()} size={40} />
      <View style={styles.sep} />
      <IconButton icon="maximize" label="Fit route" variant="plain" onPress={() => mapRef.current?.fitAll()} size={40} />
      {onLocate ? (
        <>
          <View style={styles.sep} />
          <IconButton icon="crosshair" label="My location" variant="plain" onPress={onLocate} size={40} />
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', right: spacing.md, backgroundColor: colors.white, borderRadius: 14, borderWidth: 1, borderColor: colors.border, padding: 2 },
  sep: { height: 1, backgroundColor: colors.border, marginHorizontal: 8 },
});
