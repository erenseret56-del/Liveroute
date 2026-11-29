import * as Location from 'expo-location';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Linking, Platform, View } from 'react-native';

import { ServiceStatusSheet } from '@/components/cards/ServiceStatus';
import { AppText } from '@/components/common/AppText';
import { BottomSheet } from '@/components/common/BottomSheet';
import { Button } from '@/components/common/Button';
import { Segmented, TextField, Toggle } from '@/components/common/Inputs';
import { Divider, FadeIn, Header, Screen, SectionHeader } from '@/components/common/Layout';
import { Avatar, Card, ListRow, Tag } from '@/components/common/Surfaces';
import { LanguagePicker } from '@/components/voice/LanguageSelector';
import { spacing } from '@/constants/theme';
import { getLanguage } from '@/constants/languages';
import { useApp } from '@/contexts/AppContext';
import { useData } from '@/contexts/DataContext';
import { useToast } from '@/contexts/ToastContext';
import { speak } from '@/services/speech/tts';
import type { Role, UserProfile } from '@/types';
import { validateEmail, validateName, validatePhone } from '@/utils/validation';

function Group({ children }: { children: React.ReactNode }) {
  const items = React.Children.toArray(children).filter(Boolean);
  return (
    <Card padded={false} style={{ paddingHorizontal: spacing.md }}>
      {items.map((c, i) => (
        <View key={i}>
          {c}
          {i < items.length - 1 ? <Divider inset={48} /> : null}
        </View>
      ))}
    </Card>
  );
}

function PersonalSheet({ visible, onClose, profile, onSave }: { visible: boolean; onClose: () => void; profile: UserProfile; onSave: (p: UserProfile) => void }) {
  const [p, setP] = useState(profile);
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  useEffect(() => {
    if (visible) {
      setP(profile);
      setErrors({});
    }
  }, [visible, profile]);
  const save = () => {
    const e = { name: validateName(p.name), phone: validatePhone(p.phone), email: validateEmail(p.email) };
    setErrors(e);
    if (Object.values(e).some(Boolean)) return;
    onSave({ name: p.name.trim(), phone: p.phone.trim(), email: p.email.trim() });
    onClose();
  };
  return (
    <BottomSheet visible={visible} onClose={onClose} title="Personal details" footer={<Button title="Save details" onPress={save} />}>
      <View style={{ gap: spacing.md }}>
        <TextField label="Full name" value={p.name} onChangeText={(name) => setP({ ...p, name })} error={errors.name} autoComplete="name" />
        <TextField label="Mobile number" value={p.phone} onChangeText={(phone) => setP({ ...p, phone })} error={errors.phone} keyboardType="phone-pad" autoComplete="tel" hint="10-digit Indian mobile number" />
        <TextField label="Email (optional)" value={p.email} onChangeText={(email) => setP({ ...p, email })} error={errors.email} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
      </View>
    </BottomSheet>
  );
}

export function ProfileSettings({ role }: { role: Role }) {
  const app = useApp();
  const data = useData();
  const toast = useToast();
  const [sheet, setSheet] = useState<'personal' | 'status' | 'logout' | 'reset' | null>(null);
  const [locPerm, setLocPerm] = useState<'granted' | 'denied' | 'undetermined' | 'unknown'>('unknown');
  const profile = role === 'customer' ? app.customerProfile : app.agentProfile;
  const language = role === 'customer' ? app.customerLanguage : app.agentLanguage;

  const refreshPerm = async () => {
    try {
      const p = await Location.getForegroundPermissionsAsync();
      setLocPerm(p.granted ? 'granted' : p.canAskAgain ? 'undetermined' : 'denied');
    } catch {
      setLocPerm('unknown');
    }
  };
  useEffect(() => {
    refreshPerm();
  }, []);

  const requestLocation = async () => {
    if (locPerm === 'denied' && Platform.OS !== 'web') return Linking.openSettings();
    await Location.requestForegroundPermissionsAsync().catch(() => null);
    refreshPerm();
  };

  const n = app.notifications;
  const pv = app.privacy;
  const ap = app.agentPrefs;

  return (
    <Screen>
      <Header back={false} title="Profile" />
      <FadeIn>
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }} onPress={() => setSheet('personal')} accessibilityLabel="Edit personal details">
          <Avatar name={profile.name} size={56} tone={role === 'agent' ? 'champagne' : 'soft'} />
          <View style={{ flex: 1 }}>
            <AppText variant="headline">{profile.name}</AppText>
            <AppText variant="callout" color="textSecondary">
              {profile.phone}
            </AppText>
            <Tag label={role === 'customer' ? 'Customer' : 'Delivery agent'} tone={role === 'customer' ? 'info' : 'champagne'} style={{ marginTop: 6 }} />
          </View>
        </Card>
      </FadeIn>

      <SectionHeader title="Account" />
      <Group>
        <ListRow icon="user" title="Personal details" subtitle={[profile.email, profile.phone].filter(Boolean).join(' · ')} onPress={() => setSheet('personal')} />
        {role === 'customer' ? <ListRow icon="map-pin" title="Saved addresses" subtitle={`${data.addresses.length} saved`} onPress={() => router.push('/customer/addresses')} /> : null}
        {role === 'agent' ? (
          <ListRow icon="power" title="Availability" subtitle={app.agentOnline ? 'Online — receiving deliveries' : 'Offline'} right={<Toggle value={app.agentOnline} onChange={(v) => app.update({ agentOnline: v })} label="Online" />} chevron={false} />
        ) : null}
      </Group>

      <SectionHeader title="Language" />
      <LanguagePicker
        label="Preferred language"
        value={language}
        onChange={(l) => {
          app.update(role === 'customer' ? { customerLanguage: l } : { agentLanguage: l });
          toast(`Language set to ${getLanguage(l).label}`, 'success');
        }}
      />

      {role === 'agent' ? (
        <>
          <SectionHeader title="Voice guidance" />
          <Group>
            <ListRow icon="volume-2" title="Spoken guidance" subtitle="Read turns and doorstep clues aloud" right={<Toggle value={ap.voiceGuidance} onChange={(v) => app.update({ agentPrefs: { ...ap, voiceGuidance: v } })} label="Spoken guidance" />} chevron={false} />
            <ListRow icon="headphones" title="Hands-free by default" subtitle="Start navigation in hands-free mode" right={<Toggle value={ap.handsFreeDefault} onChange={(v) => app.update({ agentPrefs: { ...ap, handsFreeDefault: v } })} label="Hands-free default" />} chevron={false} />
            <View style={{ paddingVertical: spacing.sm, gap: spacing.xs }}>
              <AppText variant="bodyMedium">Speech rate</AppText>
              <Segmented
                options={[
                  { value: '0.8', label: 'Slow' },
                  { value: '1', label: 'Normal' },
                  { value: '1.2', label: 'Fast' },
                ]}
                value={String(ap.speechRate)}
                onChange={(v) => app.update({ agentPrefs: { ...ap, speechRate: Number(v) } })}
              />
              <Button
                title="Test voice"
                icon="play"
                size="sm"
                variant="ghost"
                full={false}
                onPress={() => speak(language === 'hi' ? 'अगला मोड़: 200 मीटर में बाएँ मुड़िए।' : 'In 200 metres, turn left.', { language: language === 'hi' ? 'hi' : 'en', rate: ap.speechRate })}
              />
            </View>
          </Group>

          <SectionHeader title="Navigation preferences" />
          <Group>
            <ListRow icon="map-pin" title="Auto arrival mode" subtitle="Open arrival mode within 200 m" right={<Toggle value={ap.autoArrivalMode} onChange={(v) => app.update({ agentPrefs: { ...ap, autoArrivalMode: v } })} label="Auto arrival mode" />} chevron={false} />
            <ListRow icon="eye" title="Read doorstep clues on arrival" right={<Toggle value={ap.readCluesAloud} onChange={(v) => app.update({ agentPrefs: { ...ap, readCluesAloud: v } })} label="Read clues" />} chevron={false} />
            <View style={{ paddingVertical: spacing.sm, gap: spacing.xs }}>
              <AppText variant="bodyMedium">Demo ride speed</AppText>
              <AppText variant="caption" color="textSecondary">
                Used only by the labelled ride simulation.
              </AppText>
              <Segmented
                options={[
                  { value: '18', label: '18 km/h' },
                  { value: '28', label: '28 km/h' },
                  { value: '60', label: 'Fast demo' },
                ]}
                value={String(ap.simulationSpeedKmh)}
                onChange={(v) => app.update({ agentPrefs: { ...ap, simulationSpeedKmh: Number(v) } })}
              />
            </View>
          </Group>
        </>
      ) : null}

      <SectionHeader title="Permissions" />
      <Group>
        <ListRow
          icon="navigation"
          title="Location"
          subtitle={locPerm === 'granted' ? 'Allowed while using the app' : locPerm === 'denied' ? 'Denied — open settings to allow' : 'Not yet allowed'}
          right={locPerm === 'granted' ? <Tag label="On" tone="success" /> : <Button title={locPerm === 'denied' && Platform.OS !== 'web' ? 'Settings' : 'Allow'} size="sm" variant="soft" full={false} onPress={requestLocation} />}
          chevron={false}
        />
      </Group>

      <SectionHeader title="Notifications" />
      <Group>
        <ListRow icon="bell" title="Delivery updates" right={<Toggle value={n.deliveryUpdates} onChange={(v) => app.update({ notifications: { ...n, deliveryUpdates: v } })} label="Delivery updates" />} chevron={false} />
        <ListRow icon="map" title={role === 'customer' ? 'Arrival alerts (2 min away)' : 'New delivery alerts'} right={<Toggle value={n.arrivalAlerts} onChange={(v) => app.update({ notifications: { ...n, arrivalAlerts: v } })} label="Arrival alerts" />} chevron={false} />
        <ListRow icon="gift" title="Offers & news" right={<Toggle value={n.promotions} onChange={(v) => app.update({ notifications: { ...n, promotions: v } })} label="Offers" />} chevron={false} />
      </Group>

      <SectionHeader title="Privacy" />
      <Group>
        {role === 'customer' ? (
          <ListRow icon="share-2" title="Share live location on arrival" subtitle="Ask before sharing, every time" right={<Toggle value={pv.shareLiveLocationOnArrival} onChange={(v) => app.update({ privacy: { ...pv, shareLiveLocationOnArrival: v } })} label="Share on arrival" />} chevron={false} />
        ) : null}
        <ListRow icon="mic" title="Keep voice recordings" subtitle="Off: audio is discarded after transcription" right={<Toggle value={pv.keepVoiceRecordings} onChange={(v) => app.update({ privacy: { ...pv, keepVoiceRecordings: v } })} label="Keep recordings" />} chevron={false} />
        {role === 'customer' ? (
          <ListRow icon="edit" title="Allow agent corrections" subtitle="Agents can improve your saved directions" right={<Toggle value={pv.allowCorrectionsFromAgents} onChange={(v) => app.update({ privacy: { ...pv, allowCorrectionsFromAgents: v } })} label="Allow corrections" />} chevron={false} />
        ) : null}
      </Group>

      <SectionHeader title="Support" />
      <Group>
        <ListRow icon="help-circle" title="Help & support" subtitle="FAQs, demo guide and contact" onPress={() => router.push('/settings/help')} />
        <ListRow icon="activity" title="Service status" subtitle={app.services.backend ? 'Backend connected' : 'Demo mode'} onPress={() => setSheet('status')} />
        <ListRow icon="message-circle" title="Translation console" subtitle="Customer ⇄ agent live translation" onPress={() => router.push({ pathname: '/translate', params: { as: role } })} />
      </Group>

      <SectionHeader title="Demo" />
      <Group>
        <ListRow icon="repeat" title={`Switch to ${role === 'customer' ? 'delivery agent' : 'customer'}`} onPress={() => {
          app.setRole(role === 'customer' ? 'agent' : 'customer');
          router.replace(role === 'customer' ? '/agent/dashboard' : '/customer/home');
        }} />
        <ListRow icon="rotate-ccw" title="Reset demo data" subtitle="Restore sample addresses and deliveries" onPress={() => setSheet('reset')} />
      </Group>

      <View style={{ marginTop: spacing.xl }}>
        <Button title="Log out" variant="danger" icon="log-out" onPress={() => setSheet('logout')} />
      </View>
      <AppText variant="caption" color="textTertiary" align="center" style={{ marginTop: spacing.md }}>
        LiveRoute prototype · v1.0
      </AppText>

      <PersonalSheet
        visible={sheet === 'personal'}
        onClose={() => setSheet(null)}
        profile={profile}
        onSave={(p) => {
          app.update(role === 'customer' ? { customerProfile: p } : { agentProfile: p });
          toast('Details saved', 'success');
        }}
      />
      <ServiceStatusSheet visible={sheet === 'status'} onClose={() => setSheet(null)} />
      <BottomSheet
        visible={sheet === 'logout'}
        onClose={() => setSheet(null)}
        title="Log out?"
        subtitle="You’ll return to role selection. Your saved addresses stay on this device."
        footer={
          <View style={{ gap: spacing.xs }}>
            <Button
              title="Log out"
              variant="danger"
              onPress={() => {
                setSheet(null);
                app.setRole(null);
                router.replace('/role');
              }}
            />
            <Button title="Cancel" variant="secondary" onPress={() => setSheet(null)} />
          </View>
        }
      >
        <View />
      </BottomSheet>
      <BottomSheet
        visible={sheet === 'reset'}
        onClose={() => setSheet(null)}
        title="Reset demo data?"
        subtitle="Addresses, deliveries and corrections are replaced with the original sample data."
        footer={
          <View style={{ gap: spacing.xs }}>
            <Button
              title="Reset"
              variant="danger"
              icon="rotate-ccw"
              onPress={() => {
                data.resetDemo();
                setSheet(null);
                toast('Demo data restored', 'success');
              }}
            />
            <Button title="Cancel" variant="secondary" onPress={() => setSheet(null)} />
          </View>
        }
      >
        <View />
      </BottomSheet>
    </Screen>
  );
}
