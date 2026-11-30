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
    q: 'Does LiveRoute record my calls automatically?',
    a: 'No. LiveRoute never intercepts calls. You answer in your delivery app, put the customer on speaker, confirm they agreed, and capture through your microphone. Audio is discarded after transcription unless you choose to keep recordings.',
  },
  {
    q: 'How does LiveRoute find the right customer?',
    a: 'The customer’s words are transcribed (Sarvam AI or Whisper via the LiveRoute backend) and structured into landmarks, turns and gate clues (Gemini, or an on-device parser). These are compared with every active order on your selected platform — landmarks, gate colour, turn direction, locality, building type and distance — and ranked with an explanation. You always confirm.',
  },
  {
    q: 'Why does it say “Several orders fit”?',
    a: 'When the top candidates score closely, LiveRoute won’t guess. Ask the customer for the last digits of the order ID or the gate colour, then pick.',
  },
  {
    q: 'Can LiveRoute see my Swiggy or Zomato orders?',
    a: 'Only through an authorised partner integration. This prototype uses a clearly labelled demo adapter with sample orders for each platform.',
  },
  {
    q: 'What is address memory?',
    a: 'Doorstep knowledge learned from confirmed calls and your spoken corrections. It is keyed by address, so it helps on every platform that delivers there.',
  },
  {
    q: 'What is a DIGIPIN?',
    a: 'India Post’s 10-character digital address for a ~4 m × 4 m grid cell, computed from coordinates with the official open-source algorithm — never random.',
  },
];

const DEMOS = [
  { t: 'Find customer', s: 'Find Customer tab → confirm consent → pick “Hinglish · medical shop, blue gate” under Simulated calls (or record) → Find matching order → review ranked customers → select → Confirm customer & navigate.' },
  { t: 'Deliver & correct', s: 'Navigation → Start ride → Skip to arrival zone → Confirm delivery → Record feedback → Type instead → Insert demo sample → Save correction.' },
  { t: 'Memory in action', s: 'Profile → Address memory shows the updated doorstep. Calls to that address now match using the learned clues.' },
  { t: 'Translation', s: 'Profile → Translation console. Customer Kannada, you Hindi. Pick a phrase or speak; play the translation aloud.' },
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
