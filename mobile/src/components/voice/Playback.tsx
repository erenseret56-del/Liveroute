import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import React from 'react';

import { Button } from '@/components/common/Button';

/** Play back a recorded clip. */
export function PlaybackButton({ uri, label = 'Play recording' }: { uri: string; label?: string }) {
  const player = useAudioPlayer(uri);
  const status = useAudioPlayerStatus(player);
  const playing = status.playing;
  return (
    <Button
      title={playing ? 'Pause' : label}
      icon={playing ? 'pause' : 'play'}
      variant="secondary"
      size="sm"
      full={false}
      onPress={async () => {
        if (playing) player.pause();
        else {
          if (status.didJustFinish || (status.duration > 0 && status.currentTime >= status.duration - 0.05)) await player.seekTo(0);
          player.play();
        }
      }}
    />
  );
}
