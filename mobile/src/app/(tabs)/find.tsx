import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { Button } from '@/components/common/Button';
import { Icon } from '@/components/common/Icon';
import { TextField, Toggle } from '@/components/common/Inputs';
import { FadeIn, Header, Screen, SectionHeader } from '@/components/common/Layout';
import { PressableScale } from '@/components/common/PressableScale';
import { Card, DemoBadge, Notice, SourceBadge } from '@/components/common/Surfaces';
import { LanguageChips } from '@/components/voice/LanguageSelector';
import { TypewriterText } from '@/components/voice/TypewriterText';
import { VoiceCapturePanel } from '@/components/voice/VoiceCapturePanel';
import { ProcessingSteps, type ProcessStep } from '@/components/voice/VoiceControls';
import { colors, radius, spacing } from '@/constants/theme';
import { getLanguage } from '@/constants/languages';
import { getPlatform } from '@/constants/platforms';
import { useApp } from '@/contexts/AppContext';
import { useCall } from '@/contexts/CallContext';
import { useData } from '@/contexts/DataContext';
import { DEMO_CALLS, type DemoCall } from '@/data/demo';
import { getLocationPermission, useCurrentLocation } from '@/hooks/useCurrentLocation';
import { extractAddress } from '@/services/ai/extraction';
import { matchOrders } from '@/services/matching/matchOrders';
import type { ResultSource } from '@/types';
import { uid } from '@/utils/id';
import { validateTranscript } from '@/utils/validation';

type Stage = 'capture' | 'review' | 'processing';

/** Call assistant: capture the customer's spoken directions with consent and find their order. */
export default function FindCustomer() {
  const app = useApp();
  const data = useData();
  const { call, patch, reset } = useCall();
  const [stage, setStage] = useState<Stage>('capture');
  const [text, setText] = useState('');
  const [source, setSource] = useState<ResultSource | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [steps, setSteps] = useState<ProcessStep[]>([]);
  const loc = useCurrentLocation(false);
  const platform = getPlatform(app.platform);
  const active = data.activeOrders(app.platform);
  const lang = getLanguage(call.language);
  const consentRequired = app.privacy.consentReminder;
  const demoCalls = DEMO_CALLS.filter((c) => c.platform === app.platform);

  useEffect(() => {
    getLocationPermission().then((p) => {
      if (p === 'granted') loc.request();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onTranscript = (t: string, s: ResultSource, uri: string | null) => {
    setText(t);
    setSource(s);
    setRevealed(s === 'manual');
    setEditing(false);
    patch({ transcript: t, transcriptSource: s, audioUri: uri });
    setStage('review');
  };

  const pickDemoCall = (c: DemoCall) => {
    patch({ language: c.language });
    onTranscript(c.transcript, 'demo', null);
  };

  const process = async () => {
    const err = validateTranscript(text);
    setError(err);
    if (err) return;
    setStage('processing');
    const aiName = app.services.ai ? `Gemini (${app.services.ai})` : 'On-device parser';
    setSteps([
      { key: 't', label: 'Customer’s directions captured', status: 'done', detail: source === 'demo' ? 'Simulated call (demo)' : source === 'manual' ? 'Typed by you' : `Speech-to-text · ${source}` },
      { key: 'x', label: 'Extracting landmarks, turns and gate clues', status: 'active', detail: aiName },
      { key: 'm', label: `Matching against ${active.length} active ${platform.name} order${active.length === 1 ? '' : 's'}`, status: 'pending' },
    ]);
    const started = Date.now();
    const outcome = await extractAddress(text.trim(), call.language, !!app.services.ai);
    await new Promise((r) => setTimeout(r, Math.max(0, 800 - (Date.now() - started))));
    setSteps((s) =>
      s.map((x) =>
        x.key === 'x'
          ? { ...x, status: 'done', detail: outcome.fallbackReason ? `Fell back to on-device parser — ${outcome.fallbackReason}` : `${outcome.result.landmarks.length} landmark(s), ${outcome.result.directions.length} step(s), ${outcome.result.visualClues.length} clue(s)` }
          : x.key === 'm'
            ? { ...x, status: 'active' }
            : x,
      ),
    );
    const match = await matchOrders(outcome.result, active, data.memories, loc.coordinate, !!app.services.ai);
    await new Promise((r) => setTimeout(r, 500));
    const top = match.candidates[0];
    setSteps((s) =>
      s.map((x) =>
        x.key === 'm'
          ? {
              ...x,
              status: 'done',
              detail: !top ? 'No active orders to compare' : match.lowConfidence ? 'No confident match — review candidates' : match.ambiguous ? 'Several orders fit — confirm carefully' : `Best match ${Math.round(top.score * 100)}%`,
            }
          : x,
      ),
    );
    const callId = uid('call-');
    data.saveCall({
      id: callId,
      platform: platform.id,
      language: call.language,
      transcript: text.trim(),
      transcriptSource: source ?? 'manual',
      structured: outcome.result,
      candidateOrderIds: match.candidates.map((c) => c.orderId),
      matchedOrderId: null,
      createdAt: new Date().toISOString(),
    });
    patch({ callId, transcript: text.trim(), structured: outcome.result, extractionFallback: outcome.fallbackReason, match });
    await new Promise((r) => setTimeout(r, 350));
    router.push('/match');
    setStage('review');
  };

  const restart = () => {
    reset({ language: call.language, consent: call.consent });
    setText('');
    setSource(null);
    setStage('capture');
  };

  return (
    <Screen
      footer={
        stage === 'review' ? (
          <View style={{ gap: spacing.xs }}>
            <Button title="Find matching order" icon="search" onPress={process} disabled={!active.length} />
            <Button title="Capture again" icon="mic" variant="ghost" onPress={restart} />
          </View>
        ) : undefined
      }
    >
      <Header
        back={false}
        overline={`Call assistant · ${platform.name}`}
        title={stage === 'processing' ? 'Finding your customer' : 'Find customer'}
        subtitle={stage === 'capture' ? 'Customer calling with directions? Put them on speaker and capture what they say.' : undefined}
      />

      {stage === 'capture' ? (
        <FadeIn style={{ gap: spacing.lg }}>
          {!active.length ? <Notice tone="warning" title="No active orders" body={`There are no active ${platform.name} orders to match against.`} /> : null}

          <Card style={{ gap: spacing.sm }}>
            <AppText variant="overline" color="textSecondary">
              Before you capture
            </AppText>
            {['Answer the call in your delivery app as usual.', 'Turn on speaker so the phone microphone can hear the customer.', 'Tell the customer you are noting their directions.'].map((t, i) => (
              <View key={t} style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' }}>
                <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: colors.softBlue, alignItems: 'center', justifyContent: 'center' }}>
                  <AppText variant="caption" color="navy">
                    {i + 1}
                  </AppText>
                </View>
                <AppText variant="callout" style={{ flex: 1 }}>
                  {t}
                </AppText>
              </View>
            ))}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs, padding: spacing.sm, borderRadius: radius.md, backgroundColor: colors.background }}>
              <Icon name="check-square" size={18} color={call.consent ? 'success' : 'textSecondary'} />
              <AppText variant="bodyMedium" style={{ flex: 1 }}>
                Customer agreed to be recorded
              </AppText>
              <Toggle value={call.consent} onChange={(v) => patch({ consent: v })} label="Customer consent" />
            </View>
            <AppText variant="caption" color="textSecondary">
              LiveRoute never intercepts or records calls by itself. It only listens through your microphone while you capture, and audio is discarded after transcription unless you keep recordings.
            </AppText>
          </Card>

          <View style={{ gap: spacing.xs }}>
            <AppText variant="overline" color="textSecondary">
              Customer’s language
            </AppText>
            <LanguageChips value={call.language} onChange={(l) => patch({ language: l })} />
          </View>

          <VoiceCapturePanel
            key={call.language}
            language={call.language}
            languageLabel={lang.label}
            sttProvider={app.services.stt}
            demoText={demoCalls.find((c) => c.language === call.language)?.transcript ?? demoCalls[0]?.transcript ?? null}
            demoLabel="Use a simulated call (demo)"
            typePlaceholder="Type what the customer said, e.g. Medical shop ke paas aao, wahan se left, blue gate wala apartment"
            validate={validateTranscript}
            blockedReason={consentRequired && !call.consent ? 'Confirm customer consent to start capture' : null}
            onTranscript={onTranscript}
          />
          <AppText variant="caption" color="textTertiary" align="center">
            Live transcription isn’t available on this device yet — the transcript appears when you stop capturing.
          </AppText>

          {demoCalls.length ? (
            <View>
              <SectionHeader title="Simulated calls" />
              <View style={{ gap: 6 }}>
                {demoCalls.map((c) => (
                  <PressableScale key={c.id} onPress={() => pickDemoCall(c)} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white }} accessibilityLabel={`Use simulated call: ${c.title}`}>
                    <Icon name="phone-incoming" size={16} color="blue" />
                    <View style={{ flex: 1 }}>
                      <AppText variant="bodyMedium">{c.title}</AppText>
                      <AppText variant="caption" color="textSecondary" numberOfLines={1}>
                        “{c.transcript}”
                      </AppText>
                    </View>
                    <DemoBadge />
                  </PressableScale>
                ))}
              </View>
            </View>
          ) : null}
        </FadeIn>
      ) : null}

      {stage === 'review' ? (
        <FadeIn style={{ gap: spacing.md }}>
          <Card style={{ gap: spacing.sm }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <AppText variant="overline" color="textSecondary">
                Customer said · {lang.label}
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
            {error && !editing ? (
              <AppText variant="caption" color="error">
                {error}
              </AppText>
            ) : null}
          </Card>
          {source === 'demo' ? <Notice tone="warning" title="Simulated call" body="This sample conversation stands in for a real call capture." /> : null}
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
