import React, { useState } from 'react';
import { Linking, View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { Button } from '@/components/common/Button';
import { Icon } from '@/components/common/Icon';
import { Divider, FadeIn as Enter, Header, Screen, SectionHeader } from '@/components/common/Layout';
import { PressableScale } from '@/components/common/PressableScale';
import { Card } from '@/components/common/Surfaces';
import { spacing } from '@/constants/theme';

const FAQ = [
  {
    q: 'How does LiveRoute understand my spoken address?',
    a: 'Your recording is transcribed by a speech-to-text service (Sarvam AI or Whisper, via the LiveRoute backend). An AI model (Gemini) then extracts landmarks, turns and visual clues. Without those services, an on-device rule parser is used and clearly labelled.',
  },
  {
    q: 'Is my voice stored?',
    a: 'By default, recordings are discarded after transcription. You can change this under Profile → Privacy.',
  },
  {
    q: 'What is a DIGIPIN?',
    a: 'India Post’s 10-character digital address for a ~4 m × 4 m grid cell. LiveRoute computes it from your confirmed doorstep pin using the official open-source algorithm — it is never random.',
  },
  {
    q: 'Why does the map say “Not found — confirm on map”?',
    a: 'LiveRoute only marks a landmark as matched when a real map search returns it near your pin. If it can’t, it asks you to confirm instead of guessing.',
  },
  {
    q: 'How do agent corrections work?',
    a: 'After a delivery, the agent can speak a correction such as “the gate is behind the dairy”. LiveRoute turns it into updated directions and saves them for the next delivery.',
  },
];

const DEMOS = [
  { t: 'Demo 1 — Voice to route', s: 'Customer → Speak your address → pick Hinglish/Telugu → record → confirm → review → map → confirm doorstep.' },
  { t: 'Demo 2 — Translation', s: 'Profile → Translation console. Customer Telugu, agent Hindi. Pick a phrase or speak; play the translation aloud.' },
  { t: 'Demo 3 — Learning from corrections', s: 'Agent → deliver the demo order → record a correction → save. Then open the same address as the customer to see the improved directions.' },
];

function Faq({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <PressableScale onPress={() => setOpen(!open)} accessibilityState={{ expanded: open }} accessibilityLabel={q} scaleTo={0.99}>
      <View style={{ paddingVertical: spacing.md, gap: spacing.xs }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <AppText variant="bodyMedium" style={{ flex: 1 }}>
            {q}
          </AppText>
          <Icon name={open ? 'chevron-up' : 'chevron-down'} size={18} color="textSecondary" />
        </View>
        {open ? (
          <Enter duration={250} offset={4}>
            <AppText variant="callout" color="textSecondary">
              {a}
            </AppText>
          </Enter>
        ) : null}
      </View>
    </PressableScale>
  );
}

export default function Help() {
  return (
    <Screen>
      <Header title="Help & support" subtitle="Answers, demo walkthroughs and how to reach us." />
      <Enter>
        <SectionHeader title="Demo walkthrough" />
        <Card style={{ gap: spacing.md }}>
          {DEMOS.map((d) => (
            <View key={d.t} style={{ gap: 2 }}>
              <AppText variant="bodyMedium">{d.t}</AppText>
              <AppText variant="callout" color="textSecondary">
                {d.s}
              </AppText>
            </View>
          ))}
        </Card>
      </Enter>
      <Enter index={1}>
        <SectionHeader title="Frequently asked" />
        <Card padded={false} style={{ paddingHorizontal: spacing.md }}>
          {FAQ.map((f, i) => (
            <View key={f.q}>
              <Faq q={f.q} a={f.a} />
              {i < FAQ.length - 1 ? <Divider /> : null}
            </View>
          ))}
        </Card>
      </Enter>
      <Enter index={2}>
        <SectionHeader title="Contact" />
        <Button title="Email support" icon="mail" variant="secondary" onPress={() => Linking.openURL('mailto:support@liveroute.example?subject=LiveRoute%20support')} />
      </Enter>
    </Screen>
  );
}
