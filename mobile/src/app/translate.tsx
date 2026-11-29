import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { Button, IconButton } from '@/components/common/Button';
import { Icon } from '@/components/common/Icon';
import { Segmented, Toggle } from '@/components/common/Inputs';
import { FadeIn, Header, Screen, SectionHeader } from '@/components/common/Layout';
import { PressableScale } from '@/components/common/PressableScale';
import { Card, Notice, SourceBadge, Tag } from '@/components/common/Surfaces';
import { LanguagePicker } from '@/components/voice/LanguageSelector';
import { VoiceCapturePanel } from '@/components/voice/VoiceCapturePanel';
import { colors, radius, spacing } from '@/constants/theme';
import { getLanguage } from '@/constants/languages';
import { useApp } from '@/contexts/AppContext';
import { useData } from '@/contexts/DataContext';
import { describeError } from '@/services/api/client';
import { speak } from '@/services/speech/tts';
import { phrasebookFor, translateText } from '@/services/translation/translate';
import type { LanguageCode, ResultSource } from '@/types';
import { uid } from '@/utils/id';

interface Message {
  id: string;
  speaker: 'customer' | 'agent';
  original: string;
  from: LanguageCode;
  translated: string | null;
  to: LanguageCode;
  inputSource: ResultSource;
  source: ResultSource | null;
  provider: string | null;
  error: string | null;
  pending: boolean;
}

function Bubble({ m, rate }: { m: Message; rate: number }) {
  const mine = m.speaker === 'customer';
  return (
    <View style={[styles.bubble, mine ? styles.left : styles.right]}>
      <View style={styles.bubbleHead}>
        <Tag label={mine ? 'Customer' : 'Agent'} tone={mine ? 'info' : 'champagne'} icon={mine ? 'user' : 'navigation'} />
        <SourceBadge source={m.inputSource} />
      </View>
      <View style={{ gap: 4 }}>
        <AppText variant="overline" color="textSecondary">
          Original · {getLanguage(m.from).label}
        </AppText>
        <View style={styles.lineRow}>
          <AppText variant="body" style={{ flex: 1 }}>
            {m.original}
          </AppText>
          <IconButton icon="volume-2" label="Play original" size={34} variant="plain" onPress={() => speak(m.original, { language: m.from, rate })} />
        </View>
      </View>
      <View style={styles.translated}>
        <View style={styles.lineRow}>
          <AppText variant="overline" color="blue" style={{ flex: 1 }}>
            Translated · {getLanguage(m.to).label}
          </AppText>
          {m.source ? <SourceBadge source={m.source} /> : null}
        </View>
        {m.pending ? (
          <ActivityIndicator color={colors.navy} style={{ alignSelf: 'flex-start' }} />
        ) : m.translated ? (
          <View style={styles.lineRow}>
            <AppText variant="subtitle" style={{ flex: 1 }}>
              {m.translated}
            </AppText>
            <IconButton icon="volume-2" label="Play translation" size={34} variant="soft" onPress={() => speak(m.translated!, { language: m.to, rate })} />
          </View>
        ) : (
          <AppText variant="callout" color="error">
            {m.error}
          </AppText>
        )}
        {m.provider ? (
          <AppText variant="caption" color="textTertiary">
            {m.provider}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

export default function Translate() {
  const params = useLocalSearchParams<{ deliveryId?: string; as?: string }>();
  const app = useApp();
  const data = useData();
  const delivery = params.deliveryId ? data.getDelivery(params.deliveryId) : undefined;
  const [customerLang, setCustomerLang] = useState<LanguageCode>(delivery?.customerLanguage ?? app.customerLanguage);
  const [agentLang, setAgentLang] = useState<LanguageCode>(app.agentLanguage);
  const [speaker, setSpeaker] = useState<'customer' | 'agent'>(params.as === 'agent' ? 'agent' : 'customer');
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [messages, setMessages] = useState<Message[]>([]);
  const [panelKey, setPanelKey] = useState(0);

  const from = speaker === 'customer' ? customerLang : agentLang;
  const to = speaker === 'customer' ? agentLang : customerLang;
  const phrases = phrasebookFor(from);
  const rate = app.agentPrefs.speechRate;

  const send = async (text: string, inputSource: ResultSource) => {
    const id = uid('m-');
    const m: Message = { id, speaker, original: text, from, to, inputSource, translated: null, source: null, provider: null, error: null, pending: true };
    setMessages((ms) => [m, ...ms]);
    setPanelKey((k) => k + 1);
    try {
      const r = await translateText(text, from, to, app.services.translation);
      setMessages((ms) => ms.map((x) => (x.id === id ? { ...x, translated: r.text, source: r.source, provider: r.provider, pending: false } : x)));
      if (autoSpeak) speak(r.text, { language: to, rate });
    } catch (e) {
      setMessages((ms) => ms.map((x) => (x.id === id ? { ...x, error: describeError(e), pending: false } : x)));
    }
  };

  return (
    <Screen>
      <Header
        overline={delivery ? `Order ${delivery.orderId}` : 'Live translation'}
        title="Customer ⇄ Agent"
        subtitle="Speak or pick a phrase. Each message shows the original words and the translation, clearly separated."
      />
      <FadeIn style={{ gap: spacing.sm }}>
        <View style={{ flexDirection: 'row', gap: spacing.xs, alignItems: 'center' }}>
          <View style={{ flex: 1, gap: spacing.xs }}>
            <LanguagePicker label="Customer speaks" value={customerLang} onChange={setCustomerLang} title="Customer language" />
            <LanguagePicker label="Agent hears" value={agentLang} onChange={setAgentLang} title="Agent language" />
          </View>
          <IconButton
            icon="repeat"
            label="Swap languages"
            onPress={() => {
              setCustomerLang(agentLang);
              setAgentLang(customerLang);
            }}
          />
        </View>
        {!app.services.translation ? (
          <Notice tone="warning" title="Demo phrasebook mode" body="No translation API is configured. Only the sample phrases below translate; connect the backend (Sarvam or Gemini) for any sentence." />
        ) : null}
      </FadeIn>

      <FadeIn index={1}>
        <SectionHeader title="Who is speaking?" />
        <Segmented
          options={[
            { value: 'customer', label: `Customer · ${getLanguage(customerLang).label}` },
            { value: 'agent', label: `Agent · ${getLanguage(agentLang).label}` },
          ]}
          value={speaker}
          onChange={(v) => {
            setSpeaker(v);
            setPanelKey((k) => k + 1);
          }}
        />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.sm }}>
          <AppText variant="callout" color="textSecondary">
            Read translation aloud automatically
          </AppText>
          <Toggle value={autoSpeak} onChange={setAutoSpeak} label="Auto speak" />
        </View>
      </FadeIn>

      {phrases.length ? (
        <FadeIn index={2}>
          <SectionHeader title={`Demo phrases · ${getLanguage(from).label}`} />
          <View style={{ gap: 6 }}>
            {phrases.map((p) => (
              <PressableScale key={p} onPress={() => send(p, 'demo')} style={styles.phrase} accessibilityLabel={`Send phrase: ${p}`}>
                <Icon name="message-square" size={15} color="blue" />
                <AppText variant="callout" style={{ flex: 1 }}>
                  {p}
                </AppText>
                <Icon name="send" size={15} color="navy" />
              </PressableScale>
            ))}
          </View>
        </FadeIn>
      ) : null}

      {/* Not wrapped in FadeIn: the panel remounts after each message, which confuses web entering animations. */}
      <View>
        <SectionHeader title="Speak or type" />
        <VoiceCapturePanel
          key={`${panelKey}-${from}`}
          language={from}
          languageLabel={getLanguage(from).label}
          sttProvider={app.services.stt}
          demoText={phrases[0] ?? null}
          typePlaceholder="Type a message to translate"
          onTranscript={(t, s) => send(t, s)}
        />
      </View>

      <SectionHeader title="Conversation" action={messages.length ? 'Clear' : undefined} onAction={() => setMessages([])} />
      {messages.length ? (
        <View style={{ gap: spacing.sm }}>
          {messages.map((m) => (
            <Bubble key={m.id} m={m} rate={rate} />
          ))}
        </View>
      ) : (
        <Card tone="alt">
          <AppText variant="callout" color="textSecondary" align="center">
            Messages appear here with the original and translated text side by side.
          </AppText>
        </Card>
      )}
      <Button title="Done" variant="ghost" style={{ marginTop: spacing.lg }} onPress={() => router.back()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  bubble: { borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, padding: spacing.md, gap: spacing.sm },
  left: { marginRight: spacing.lg },
  right: { marginLeft: spacing.lg, backgroundColor: '#FCFBF8' },
  bubbleHead: { flexDirection: 'row', gap: 6 },
  lineRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  translated: { gap: 4, padding: spacing.sm, borderRadius: radius.md, backgroundColor: colors.softBlue + '66', borderLeftWidth: 3, borderLeftColor: colors.blue },
  phrase: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white },
});
