/**
 * Real microphone recording via expo-audio, with permission handling, pause/resume,
 * cancellation and live input level (metering) for the waveform.
 */
import {
  RecordingPresets,
  getRecordingPermissionsAsync,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { useCallback, useRef, useState } from 'react';
import { Platform } from 'react-native';

export type RecorderPhase = 'idle' | 'requesting' | 'denied' | 'recording' | 'paused' | 'stopped' | 'error';

export function useVoiceRecorder() {
  const recorder = useAudioRecorder({ ...RecordingPresets.HIGH_QUALITY, isMeteringEnabled: true });
  const state = useAudioRecorderState(recorder, 90);
  const [phase, setPhase] = useState<RecorderPhase>('idle');
  const [error, setError] = useState<string | null>(null);
  const [uri, setUri] = useState<string | null>(null);
  const [finalDuration, setFinalDuration] = useState(0);
  const busy = useRef(false);

  const ensurePermission = useCallback(async (): Promise<boolean> => {
    const current = await getRecordingPermissionsAsync().catch(() => null);
    if (current?.granted) return true;
    if (current && !current.canAskAgain) return false;
    const res = await requestRecordingPermissionsAsync().catch(() => null);
    return !!res?.granted;
  }, []);

  const start = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setError(null);
    setUri(null);
    setPhase('requesting');
    try {
      const ok = await ensurePermission();
      if (!ok) {
        setPhase('denied');
        return;
      }
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true }).catch(() => {});
      await recorder.prepareToRecordAsync();
      recorder.record();
      setPhase('recording');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not start the microphone.');
      setPhase('error');
    } finally {
      busy.current = false;
    }
  }, [ensurePermission, recorder]);

  const pause = useCallback(() => {
    try {
      recorder.pause();
      setPhase('paused');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Pause is not supported on this device.');
    }
  }, [recorder]);

  const resume = useCallback(() => {
    try {
      recorder.record();
      setPhase('recording');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not resume recording.');
    }
  }, [recorder]);

  const stop = useCallback(async (): Promise<string | null> => {
    try {
      const d = recorder.getStatus().durationMillis;
      await recorder.stop();
      setFinalDuration(d);
      const u = recorder.uri;
      setUri(u);
      setPhase('stopped');
      await setAudioModeAsync({ allowsRecording: false }).catch(() => {});
      return u;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not stop recording.');
      setPhase('error');
      return null;
    }
  }, [recorder]);

  const cancel = useCallback(async () => {
    try {
      if (phase === 'recording' || phase === 'paused') await recorder.stop();
    } catch {
      /* ignore */
    }
    setUri(null);
    setFinalDuration(0);
    setPhase('idle');
    await setAudioModeAsync({ allowsRecording: false }).catch(() => {});
  }, [phase, recorder]);

  const reset = useCallback(() => {
    setUri(null);
    setFinalDuration(0);
    setError(null);
    setPhase('idle');
  }, []);

  // Metering is in dBFS (≈ -160…0). Map speech range to 0…1.
  const db = state.metering ?? -160;
  const level = phase === 'recording' ? Math.max(0, Math.min(1, (db + 55) / 50)) : 0;
  const hasMetering = state.metering !== undefined && state.metering !== null;

  return {
    phase,
    error,
    uri,
    durationMs: phase === 'stopped' ? finalDuration : state.durationMillis,
    level,
    hasMetering,
    canPause: Platform.OS !== 'web',
    start,
    pause,
    resume,
    stop,
    cancel,
    reset,
  };
}
