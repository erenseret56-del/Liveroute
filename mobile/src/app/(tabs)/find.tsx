import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { Button } from '@/components/common/Button';
import { TextField } from '@/components/common/Inputs';
import { FadeIn, Header, Screen } from '@/components/common/Layout';
import { Card, Notice, SourceBadge } from '@/components/common/Surfaces';
import { LanguageChips } from '@/components/voice/LanguageSelector';
import { TypewriterText } from '@/components/voice/TypewriterText';
import { VoiceCapturePanel } from '@/components/voice/VoiceCapturePanel';
import { ProcessingSteps, type ProcessStep } from '@/components/voice/VoiceControls';
import { spacing } from '@/constants/theme';
import { getLanguage } from '@/constants/languages';
import { useApp } from '@/contexts/AppContext';
import { useDraft } from '@/contexts/DraftContext';
import { DEMO_TRANSCRIPTS } from '@/data/demo';
import { extractAddress } from '@/services/ai/extraction';
import type { ResultSource } from '@/types';
import { validateTranscript } from '@/utils/validation';

type Stage = 'capture' | 'review' | 'processing';

export default function VoiceCapture() {
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const { services } = useApp();
  const { draft, patch } = useDraft();
  const [stage, setStage] = useState<Stage>('capture');
  const [text, setText] = useState(draft.transcript);
  const [source, setSource] = useState<ResultSource | null>(draft.transcriptSource);
  const [revealed, setRevealed] = useState(false);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [steps, setSteps] = useState<ProcessStep[]>([]);
  const lang = getLanguage(draft.language);

  const onTranscript = (t: string, s: ResultSource, uri: string | null) => {
    setText(t);
    setSource(s);
    setRevealed(s === 'manual');
    setEditing(false);
    patch({ transcript: t, transcriptSource: s, audioUri: uri });
    setStage('review');
  };

  const process = async () => {
    const err = validateTranscript(text);
    setError(err);
    if (err) return;
    patch({ transcript: text.trim() });
    setStage('processing');
    const aiName = services.ai ? `Gemini (${services.ai})` : 'on-device parser';
    setSteps([
      { key: 't', label: 'Transcript ready', status: 'done', detail: source === 'demo' ? 'Demo sample' : source === 'manual' ? 'Typed by you' : `Speech-to-text · ${source}` },
      { key: 'x', label: 'Understanding landmarks, turns and clues', status: 'active', detail: aiName },
      { key: 'v', label: 'Checking for missing details', status: 'pending' },
    ]);
    const started = Date.now();
    const outcome = await extractAddress(text.trim(), draft.language, !!services.ai);
    // Keep the progress visible long enough to read (never faked: it waits on real work first).
    const wait = Math.max(0, 900 - (Date.now() - started));
    await new Promise((r) => setTimeout(r, wait));
    setSteps((s) =>
      s.map((x) =>
        x.key === 'x'
          ? { ...x, status: 'done', detail: outcome.fallbackReason ? `Fell back to on-device parser — ${outcome.fallbackReason}` : x.detail }
          : x.key === 'v'
            ? { ...x, status: 'active' }
            : x,
      ),
    );
    await new Promise((r) => setTimeout(r, 450));
    const n = outcome.result.clarificationNeeded.length;
    setSteps((s) => s.map((x) => (x.key === 'v' ? { ...x, status: 'done', detail: n ? `${n} question${n > 1 ? 's' : ''} for you` : 'All key details present' } : x)));
    patch({ structured: outcome.result, extractionFallback: outcome.fallbackReason });
    await new Promise((r) => setTimeout(r, 350));
    router.push('/customer/understanding');
    setStage('review');
  };

  return (
    <Screen
      footer={
        stage === 'review' ? (
          <View style={{ gap: spacing.xs }}>
            <Button title="Understand my address" icon="cpu" onPress={process} />
            <Button
              title="Re-record"
              icon="mic"
              variant="ghost"
              onPress={() => {
                setStage('capture');
                setText('');
              }}
            />
          </View>
        ) : undefined
      }
    >
      <Header
        overline={draft.editingAddressId ? 'Update address' : 'New address'}
        title={stage === 'processing' ? 'Understanding your directions' : 'Describe your doorstep'}
        subtitle={stage === 'capture' ? 'Say the landmark, the turns and what your gate looks like. Mix languages freely.' : undefined}
      />

      {stage === 'capture' ? (
        <FadeIn style={{ gap: spacing.lg }}>
          <View style={{ gap: spacing.xs }}>
            <AppText variant="overline" color="textSecondary">
              Speaking language
            </AppText>
            <LanguageChips value={draft.language} onChange={(l) => patch({ language: l })} />
          </View>
          <VoiceCapturePanel
            key={draft.language}
            language={draft.language}
            languageLabel={lang.label}
            sttProvider={services.stt}
            demoText={DEMO_TRANSCRIPTS[draft.language]}
            initialMode={mode === 'type' ? 'type' : 'speak'}
            typePlaceholder="e.g. Shiv mandir wali galli, ek left, phir seedha, neeli gate wala ghar"
            validate={validateTranscript}
            onTranscript={onTranscript}
          />
          <Card tone="alt" style={{ gap: 6 }}>
            <AppText variant="overline" color="textSecondary">
              Example
            </AppText>
            <AppText variant="body" style={{ fontStyle: 'italic' }}>
              “Shiv mandir wali galli, ek left, phir seedha, neeli gate wala ghar.”
            </AppText>
          </Card>
        </FadeIn>
      ) : null}

      {stage === 'review' ? (
        <FadeIn style={{ gap: spacing.md }}>
          <Card style={{ gap: spacing.sm }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <AppText variant="overline" color="textSecondary">
                Transcript · {lang.label}
              </AppText>
              {source ? <SourceBadge source={source} /> : null}
            </View>
            {!revealed && !editing ? (
              <TypewriterText text={text} variant="headline" style={{ fontSize: 20, lineHeight: 29 }} onDone={() => setRevealed(true)} />
            ) : editing ? (
              <TextField
                multiline
                value={text}
                onChangeText={(t) => {
                  setText(t);
                  if (error) setError(null);
                }}
                error={error}
                accessibilityLabel="Edit transcript"
                autoFocus
              />
            ) : (
              <AppText variant="headline" style={{ fontSize: 20, lineHeight: 29 }}>
                {text}
              </AppText>
            )}
            {!editing ? <Button title="Edit transcript" icon="edit-3" variant="secondary" size="sm" full={false} onPress={() => setEditing(true)} /> : null}
            {error && !editing ? <AppText variant="caption" color="error">{error}</AppText> : null}
          </Card>
          {source === 'demo' ? (
            <Notice tone="warning" title="Demo transcript" body="This sample text stands in for speech-to-text because no STT service is configured. Your recording was not transcribed." />
          ) : null}
        </FadeIn>
      ) : null}

      {stage === 'processing' ? (
        <FadeIn>
          <Card style={{ gap: spacing.md }}>
            <AppText variant="callout" color="textSecondary" numberOfLines={3} style={{ fontStyle: 'italic' }}>
              “{text}”
            </AppText>
            <ProcessingSteps steps={steps} />
          </Card>
        </FadeIn>
      ) : null}
    </Screen>
  );
}
