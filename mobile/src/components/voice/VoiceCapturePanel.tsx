/**
 * Reusable voice capture: real recording → real STT (if configured) → transcript.
 * When STT is not configured it says so, and offers typing or a clearly labelled
 * demo transcript instead of pretending to transcribe.
 */
import React, { useState } from 'react';
import { Linking, Platform, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { Button } from '@/components/common/Button';
import { Segmented, TextField } from '@/components/common/Inputs';
import { Card, Notice, Tag } from '@/components/common/Surfaces';
import { ListeningDot, MicButton, Waveform } from '@/components/voice/VoiceControls';
import { PlaybackButton } from '@/components/voice/Playback';
import { colors, spacing, typography } from '@/constants/theme';
import { useVoiceRecorder } from '@/hooks/useVoiceRecorder';
import { describeError } from '@/services/api/client';
import { transcribeAudio } from '@/services/speech/stt';
import type { LanguageCode, ResultSource } from '@/types';
import { formatClock } from '@/utils/format';

export interface VoiceCaptureProps {
  language: LanguageCode;
  languageLabel: string;
  sttProvider: string | null;
  demoText: string | null;
  initialMode?: 'speak' | 'type';
  typePlaceholder: string;
  /** When set, recording can't start (e.g. consent not yet confirmed). */
  blockedReason?: string | null;
  demoLabel?: string;
  validate?: (text: string) => string | null;
  onTranscript: (text: string, source: ResultSource, audioUri: string | null) => void;
}

export function VoiceCapturePanel({ language, languageLabel, sttProvider, demoText, initialMode = 'speak', typePlaceholder, validate, onTranscript, blockedReason, demoLabel }: VoiceCaptureProps) {
  const rec = useVoiceRecorder();
  const [mode, setMode] = useState<'speak' | 'type'>(initialMode);
  const [typed, setTyped] = useState('');
  const [typedError, setTypedError] = useState<string | null>(null);
  const [transcribing, setTranscribing] = useState(false);
  const [sttError, setSttError] = useState<string | null>(null);

  const recording = rec.phase === 'recording';
  const paused = rec.phase === 'paused';
  const stopped = rec.phase === 'stopped';

  const statusLabel =
    rec.phase === 'requesting'
      ? 'Requesting microphone…'
      : recording
        ? `Listening in ${languageLabel}…`
        : paused
          ? 'Paused'
          : stopped
            ? 'Recording ready'
            : rec.phase === 'denied'
              ? 'Microphone access denied'
              : 'Tap the microphone and speak';

  const confirm = async () => {
    if (!rec.uri) return;
    setSttError(null);
    setTranscribing(true);
    try {
      const r = await transcribeAudio(rec.uri, language, sttProvider);
      onTranscript(r.transcript, r.source, rec.uri);
    } catch (e) {
      setSttError(describeError(e));
    } finally {
      setTranscribing(false);
    }
  };

  const submitTyped = () => {
    const err = validate ? validate(typed) : typed.trim() ? null : 'Please enter some text.';
    setTypedError(err);
    if (!err) onTranscript(typed.trim(), 'manual', null);
  };

  return (
    <View style={{ gap: spacing.lg }}>
      <Segmented
        options={[
          { value: 'speak', label: 'Speak' },
          { value: 'type', label: 'Type instead' },
        ]}
        value={mode}
        onChange={(m) => {
          if (m === 'type' && (recording || paused)) rec.cancel();
          setMode(m);
        }}
      />

      {mode === 'speak' ? (
        <Card style={{ alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xl }}>
          <ListeningDot active={recording} label={blockedReason && rec.phase === 'idle' ? blockedReason : statusLabel} />
          <Waveform active={recording} level={rec.level} hasMetering={rec.hasMetering} />
          <AppText style={[typography.mono, { fontSize: 28, color: recording ? colors.navy : colors.textSecondary }]} accessibilityLabel={`Duration ${formatClock(rec.durationMs)}`}>
            {formatClock(rec.durationMs)}
          </AppText>
          <MicButton
            active={recording || paused}
            disabled={rec.phase === 'requesting' || transcribing || (!!blockedReason && !(recording || paused))}
            label={recording || paused ? 'Stop recording' : 'Start recording'}
            onPress={() => (recording || paused ? rec.stop() : rec.start())}
          />
          <View style={styles.controls}>
            {(recording || paused) && rec.canPause ? (
              <Button title={paused ? 'Resume' : 'Pause'} icon={paused ? 'play' : 'pause'} variant="secondary" size="sm" full={false} onPress={paused ? rec.resume : rec.pause} />
            ) : null}
            {recording || paused ? <Button title="Cancel" icon="x" variant="ghost" size="sm" full={false} onPress={rec.cancel} /> : null}
            {stopped && rec.uri ? <PlaybackButton uri={rec.uri} /> : null}
            {stopped ? (
              <Button
                title="Retry"
                icon="rotate-ccw"
                variant="ghost"
                size="sm"
                full={false}
                onPress={() => {
                  setSttError(null);
                  rec.reset();
                  rec.start();
                }}
              />
            ) : null}
          </View>
          {rec.phase === 'denied' ? (
            <Notice
              tone="warning"
              title="Microphone permission is off"
              body="Allow microphone access to speak your directions, or type them instead."
              action={
                <View style={{ flexDirection: 'row', gap: spacing.xs }}>
                  {Platform.OS !== 'web' ? <Button title="Open settings" size="sm" variant="secondary" full={false} onPress={() => Linking.openSettings()} /> : null}
                  <Button title="Type instead" size="sm" variant="ghost" full={false} onPress={() => setMode('type')} />
                </View>
              }
              style={{ alignSelf: 'stretch' }}
            />
          ) : null}
          {rec.phase === 'error' && rec.error ? <Notice tone="error" title="Recording problem" body={rec.error} style={{ alignSelf: 'stretch' }} /> : null}
        </Card>
      ) : (
        <View style={{ gap: spacing.sm }}>
          <Tag label="Manual text entry" tone="neutral" icon="edit-3" />
          <TextField
            multiline
            value={typed}
            onChangeText={(t) => {
              setTyped(t);
              if (typedError) setTypedError(null);
            }}
            placeholder={typePlaceholder}
            error={typedError}
            accessibilityLabel="Type directions"
          />
          {demoText ? (
            <Button title="Insert demo sample" icon="play-circle" variant="ghost" size="sm" full={false} onPress={() => setTyped(demoText)} />
          ) : null}
          <Button title="Continue" iconRight="arrow-right" onPress={submitTyped} />
        </View>
      )}

      {mode === 'speak' && stopped ? (
        <View style={{ gap: spacing.sm }}>
          {sttError ? (
            <Notice
              tone={sttProvider ? 'error' : 'warning'}
              title={sttProvider ? 'Transcription failed' : 'Speech-to-text not configured'}
              body={sttError}
              action={
                <View style={{ gap: spacing.xs }}>
                  {sttProvider ? <Button title="Retry transcription" icon="refresh-cw" size="sm" variant="secondary" onPress={confirm} /> : null}
                  {demoText ? (
                    <Button title={demoLabel ?? `Use demo transcript (${languageLabel})`} icon="play-circle" size="sm" variant="champagne" onPress={() => onTranscript(demoText, 'demo', rec.uri)} />
                  ) : null}
                  <Button title="Type it instead" icon="edit-3" size="sm" variant="ghost" onPress={() => setMode('type')} />
                </View>
              }
            />
          ) : null}
          {!sttError ? <Button title="Confirm recording" icon="check" loading={transcribing} onPress={confirm} /> : null}
          {transcribing ? (
            <AppText variant="caption" color="textSecondary" align="center">
              Transcribing with {sttProvider}…
            </AppText>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  controls: { flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap', justifyContent: 'center', minHeight: 42 },
});
