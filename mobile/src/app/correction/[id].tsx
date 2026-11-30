import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';

import { DirectionsList } from '@/components/cards/AddressCards';
import { AppText } from '@/components/common/AppText';
import { Button } from '@/components/common/Button';
import { FadeIn, Header, Screen, SectionHeader } from '@/components/common/Layout';
import { Card, EmptyState, Notice, SourceBadge, Tag } from '@/components/common/Surfaces';
import { SuccessCheck } from '@/components/common/SuccessCheck';
import { LanguageChips } from '@/components/voice/LanguageSelector';
import { VoiceCapturePanel } from '@/components/voice/VoiceCapturePanel';
import { ProcessingSteps, type ProcessStep } from '@/components/voice/VoiceControls';
import { spacing } from '@/constants/theme';
import { getLanguage } from '@/constants/languages';
import { useApp } from '@/contexts/AppContext';
import { useData } from '@/contexts/DataContext';
import { useToast } from '@/contexts/ToastContext';
import { DEMO_CORRECTION } from '@/data/demo';
import { proposeCorrection, type CorrectionProposal } from '@/services/ai/corrections';
import type { LanguageCode, ResultSource } from '@/types';

type Stage = 'record' | 'processing' | 'review' | 'saved';

/** Agent speaks what was different on the ground; LiveRoute updates the saved directions. */
export default function Correction() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const app = useApp();
  const data = useData();
  const toast = useToast();
  const d = data.getDelivery(id);
  const a = d ? data.getAddress(d.addressId) : undefined;
  const [lang, setLang] = useState<LanguageCode>('en');
  const [stage, setStage] = useState<Stage>('record');
  const [transcript, setTranscript] = useState('');
  const [inputSource, setInputSource] = useState<ResultSource>('manual');
  const [steps, setSteps] = useState<ProcessStep[]>([]);
  const [proposal, setProposal] = useState<CorrectionProposal | null>(null);

  if (!d || !a)
    return (
      <Screen>
        <Header title="Correction" />
        <EmptyState icon="edit-3" title="Delivery not found" />
      </Screen>
    );

  const previous = a.structured;

  const onTranscript = async (t: string, src: ResultSource) => {
    setTranscript(t);
    setInputSource(src);
    setStage('processing');
    setSteps([
      { key: 't', label: 'Voice note captured', status: 'done', detail: src === 'demo' ? 'Demo sample' : src === 'manual' ? 'Typed' : `Speech-to-text · ${src}` },
      { key: 'x', label: 'Extracting corrections', status: 'active', detail: app.services.ai ? `Gemini (${app.services.ai})` : 'On-device rule parser' },
      { key: 'm', label: 'Merging with saved directions', status: 'pending' },
    ]);
    const p = await proposeCorrection(previous, t, !!app.services.ai);
    setSteps((s) => s.map((x) => (x.key === 'x' ? { ...x, status: 'done', detail: p.fallbackReason ? `Fell back to on-device parser — ${p.fallbackReason}` : x.detail } : x.key === 'm' ? { ...x, status: 'active' } : x)));
    await new Promise((r) => setTimeout(r, 500));
    setSteps((s) => s.map((x) => (x.key === 'm' ? { ...x, status: 'done', detail: p.summary } : x)));
    setProposal(p);
    await new Promise((r) => setTimeout(r, 300));
    setStage('review');
  };

  const save = () => {
    if (!proposal) return;
    const c = data.saveCorrection({ addressId: a.id, deliveryId: d.id, agentName: app.agentProfile.name, transcript, proposal });
    if (!c) {
      toast('Could not save the correction', 'error');
      return;
    }
    setStage('saved');
  };

  const prevSet = new Set(previous.directions.map((x) => x.instruction.toLowerCase()));

  return (
    <Screen
      footer={
        stage === 'review' ? (
          <View style={{ gap: spacing.xs }}>
            <Button title="Save correction" icon="save" onPress={save} disabled={!app.privacy.allowCorrectionsFromAgents} />
            <Button title="Record again" icon="mic" variant="ghost" onPress={() => setStage('record')} />
          </View>
        ) : stage === 'saved' ? (
          <View style={{ gap: spacing.xs }}>
            <Button
              title="See it as the customer"
              icon="eye"
              variant="secondary"
              onPress={() => {
                app.setRole('customer');
                router.dismissAll();
                router.replace(`/customer/address/${a.id}`);
              }}
            />
            <Button title="Return to dashboard" onPress={() => router.dismissTo('/agent/dashboard')} />
          </View>
        ) : undefined
      }
    >
      <Header overline={`Order ${d.orderId}`} title="What was different?" subtitle="Speak a quick correction. The next agent to this door gets your updated directions." />

      {stage === 'record' ? (
        <FadeIn style={{ gap: spacing.lg }}>
          <View style={{ gap: spacing.xs }}>
            <AppText variant="overline" color="textSecondary">
              Your language
            </AppText>
            <LanguageChips value={lang} onChange={setLang} />
          </View>
          <VoiceCapturePanel
            key={lang}
            language={lang}
            languageLabel={getLanguage(lang).label}
            sttProvider={app.services.stt}
            demoText={lang === 'en' || lang === 'hinglish' ? DEMO_CORRECTION : null}
            typePlaceholder="e.g. The blue gate is actually behind the dairy shop. Use the second entrance."
            validate={(t) => (t.trim().split(/\s+/).length < 3 ? 'Describe the correction in a few words.' : null)}
            onTranscript={onTranscript}
          />
          <SectionHeader title="Current saved directions" />
          <DirectionsList steps={previous.directions} dense />
        </FadeIn>
      ) : null}

      {stage === 'processing' ? (
        <FadeIn>
          <Card style={{ gap: spacing.md }}>
            <AppText variant="callout" color="textSecondary" style={{ fontStyle: 'italic' }}>
              “{transcript}”
            </AppText>
            <ProcessingSteps steps={steps} />
          </Card>
        </FadeIn>
      ) : null}

      {stage === 'review' && proposal ? (
        <FadeIn style={{ gap: spacing.sm }}>
          <Card style={{ gap: spacing.xs }}>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <SourceBadge source={inputSource} />
              <SourceBadge source={proposal.source} />
            </View>
            <AppText variant="body" style={{ fontStyle: 'italic' }}>
              “{transcript}”
            </AppText>
            <AppText variant="bodyMedium">{proposal.summary}</AppText>
          </Card>
          {proposal.fallbackReason ? <Notice tone="warning" title="AI unavailable — used on-device parser" body={proposal.fallbackReason} /> : null}
          {!app.privacy.allowCorrectionsFromAgents ? <Notice tone="warning" title="Corrections disabled" body="This customer has turned off agent corrections for their addresses." /> : null}

          <SectionHeader title="Previous directions" />
          <DirectionsList steps={previous.directions} dense />

          <SectionHeader title="Updated directions" />
          <View style={{ gap: 8 }}>
            {proposal.correctedInstructions.map((st, i) => {
              const isNew = !prevSet.has(st.instruction.toLowerCase());
              return (
                <View key={`${i}-${st.instruction}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <View style={{ flex: 1 }}>
                    <DirectionsList steps={[st]} showOriginal={false} dense />
                  </View>
                  {isNew ? <Tag label="New" tone="success" /> : null}
                </View>
              );
            })}
          </View>
          {proposal.addedVisualClues.length || proposal.removedLandmarks.length || proposal.gateDescription !== previous.gateDescription ? (
            <Card style={{ gap: 6, marginTop: spacing.sm }}>
              {proposal.gateDescription !== previous.gateDescription ? <AppText variant="callout">Gate: {proposal.gateDescription ?? '—'}</AppText> : null}
              {proposal.addedVisualClues.map((c) => (
                <Tag key={c} label={`+ ${c}`} tone="champagne" icon="eye" />
              ))}
              {proposal.removedLandmarks.map((l) => (
                <Tag key={l} label={`Landmark removed: ${l}`} tone="error" />
              ))}
            </Card>
          ) : null}
        </FadeIn>
      ) : null}

      {stage === 'saved' ? (
        <View style={{ alignItems: 'center', gap: spacing.md, paddingTop: spacing.xl }}>
          <SuccessCheck />
          <AppText variant="title" align="center">
            Correction saved
          </AppText>
          <AppText variant="body" color="textSecondary" align="center">
            {a.label} is now on version {a.version}. The next delivery here starts with your updated directions.
          </AppText>
        </View>
      ) : null}
    </Screen>
  );
}
