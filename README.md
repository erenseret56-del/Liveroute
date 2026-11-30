# LiveRoute — AI companion for delivery partners

Delivery partners on Swiggy, Zomato and other platforms get calls like *“Medical shop ke paas aao, wahan se left lena, phir blue gate wala apartment.”* LiveRoute captures the customer’s spoken directions (with consent), works out **which of the partner’s active orders is calling**, navigates to the exact doorstep, and learns from the partner’s spoken corrections so the next delivery to that door is easy.

**Customers never install LiveRoute.** They stay on their delivery app. The delivery partner is the only user.

```
LIVEROUTE/
├── mobile/      Expo SDK 58 · React Native 0.88 · TypeScript · Expo Router · Reanimated 4
├── backend/     Node + Express 5 + TypeScript — holds every secret key
└── supabase/    Postgres schema with Row Level Security (partner-owned data)
```

## Flow

```
Splash → Partner onboarding → Select Swiggy / Zomato / Other → Dashboard
  → Active orders → Customer calls (in the platform app) → LiveRoute call assistant
  → Capture audio with consent → Speech-to-text → AI address extraction
  → Match spoken clues against active orders → Ranked customers → Partner confirms
  → Map navigation → Arrival / doorstep clues → Delivery complete
  → Spoken correction → Address memory (used for future matching)
```

Bottom navigation: **Home · Orders · Find Customer · History · Profile**.

---

## 1. Run it

**Requirements:** Node 22, 24 or 26 (Expo SDK 58 supports those; Node 25 works with engine warnings), and Expo Go (SDK 58) on a phone or a web browser.

```bash
# Backend (optional — the app has a demo mode without it)
cd backend
cp .env.example .env        # add any keys you have (see §2)
npm install
npm run dev                 # http://localhost:4000/api/health

# Mobile app
cd mobile
npm install
cp .env.example .env        # EXPO_PUBLIC_API_URL=http://<your-LAN-IP>:4000 on a phone
npx expo start              # w for web, or scan the QR code with Expo Go
```

Leave `EXPO_PUBLIC_API_URL` empty to run fully in **demo mode** (§3).

Checks:

```bash
cd mobile  && npx tsc --noEmit && npx expo lint && npx expo-doctor
cd backend && npm run typecheck
```

---

## 2. API keys & configuration still required

All secrets go in **`backend/.env`**. The app holds no secret keys.

| Key | Enables | Without it |
|---|---|---|
| `SARVAM_API_KEY` | Speech-to-text (Saarika) for Indian languages; translation (Sarvam Translate) | Typed input, or the clearly labelled **demo transcript** |
| `OPENAI_API_KEY` | Whisper speech-to-text (alternative to Sarvam) | — |
| `GEMINI_API_KEY` (+ `GEMINI_MODEL`, default `gemini-2.5-flash`) | AI address extraction, AI correction merging, fallback translation | On-device rule parser (labelled “On-device parser”) |
| `GOOGLE_MAPS_API_KEY` (server key) | Routes API (two-wheeler), Places API (New), Geocoding with **Address Descriptors** | OpenStreetMap: OSRM routing + Photon search (real data, public demo servers) |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | Cloud data endpoints `/api/addresses`, `/api/deliveries`, corrections | Data stays on the device (AsyncStorage) |

Mobile, optional, only for native **development builds**: `GOOGLE_MAPS_ANDROID_API_KEY` / `GOOGLE_MAPS_IOS_API_KEY`. Expo Go already includes map configuration.

**Supabase setup:** run `supabase/migrations/20261129000000_liveroute_init.sql` in the SQL editor, or `supabase db push`. The backend forwards each user’s JWT, so **RLS enforces access**. No service-role key is used for user data.

**Model names change over time.** If Sarvam or Gemini rename a model, update `SARVAM_STT_MODEL`, `SARVAM_TRANSLATE_MODEL` or `GEMINI_MODEL`. No code change is needed.

---

## 3. What is real and what is demo data

The app never pretends. Every AI, speech or map result shows a **source badge**, for example *Gemini AI*, *Sarvam AI*, *On-device parser*, *OpenStreetMap* or **Demo data**.

| Feature | Real | Demo fallback (labelled) |
|---|---|---|
| Microphone recording, playback, pause/resume | ✅ expo-audio (pause/resume on iOS and Android) | — |
| Speech-to-text | Sarvam / Whisper via backend | “Speech-to-text not configured” → type it, or use the **demo transcript** |
| Address understanding | Gemini (validated JSON) | On-device rule parser covering Hinglish plus Telugu, Hindi, Kannada, Tamil, Malayalam, Bengali and Marathi keywords. It never invents missing details. |
| Landmark matching | Google Places or Photon near the pin | Marked *unresolved* or *ambiguous*; the customer confirms on the map |
| Routes | Google Routes / OSRM road geometry | If routing fails, no line is drawn. A guessed route is never shown. |
| DIGIPIN | India Post’s official algorithm, checked against the published vectors (`4T396F42L7`) | — |
| Translation | Sarvam / Gemini | Demo phrasebook only (Telugu ⇄ Hindi ⇄ Kannada ⇄ English) |
| Text-to-speech | expo-speech (device voices) | — |
| Agent position | Live GPS | **Demo ride**: a simulated rider moving along the real route |
| Sample customers, orders and addresses | — | Badged **Demo**. Profile → Reset demo data restores them. |

---

## 4. Hackathon demo scripts (single device)

**Demo 1 — Voice → Route**
Role: Customer → **Speak your address** → pick *Telugu* or *Hinglish* → record → *Confirm recording* → (demo transcript if STT isn’t configured) → **Understand my address** → review or edit landmark, steps, clues → **Confirm address** → drag the pin, see real landmark matches, route preview and DIGIPIN → **Confirm doorstep location** → *Place demo order*.

**Demo 2 — Customer ⇄ Agent translation**
Profile → **Translation console** (also on tracking and delivery screens). Customer Telugu, agent Hindi → tap a phrase, or speak or type → the original and the translation appear in separate, labelled blocks → 🔊 plays each one with device TTS.

**Demo 3 — Learning from corrections**
Profile → *Switch to delivery agent* → current delivery → **Navigate** → *Start ride* (expand the panel for *Skip to arrival zone*) → arrival mode → **Confirm delivery** → **Record feedback** → speak, or *Type instead* → *Insert demo sample* → review previous vs updated directions → **Save correction** → **See it as the customer**: the address now shows *Directions improved by delivery agents* and version 2.

Hands-free assistant: in navigation, tap **“Agla turn kidhar hai?”** (or speak it when STT is configured). Answers come only from the route steps and the customer’s own directions, in the agent’s language.

---

## 5. Architecture

```
mobile/src
├── app/                 Expo Router screens
│   ├── index · onboarding · role · translate · settings/help
│   ├── customer/(tabs)/ home · addresses · deliveries · profile
│   ├── customer/        voice · understanding · map-confirm · address/[id] · track/[id]
│   ├── agent/(tabs)/    dashboard · navigate · deliveries · profile
│   └── agent/           delivery/[id] · navigate/[id] · arrival/[id] · correction/[id] · complete/[id]
├── components/          common (design system) · voice · maps (native + .web) · navigation · cards
├── services/            ai · speech · maps · translation · digipin · assistant · storage · api
├── contexts/            App (settings, service status) · Data (addresses, deliveries, corrections) · Draft · Toast
├── hooks/               useVoiceRecorder · useCurrentLocation · useRoute · useRideTracker
├── constants/ types/ utils/ data/demo.ts
backend/src
├── routes/ controllers/ (core, data) services/ (gemini, speech, translation, maps, schemas)
└── middleware/ (errors, auth with Supabase JWT + RLS) config/
```

**API:** `GET /api/health` · `POST /api/speech/transcribe` (multipart) · `POST /api/ai/extract` · `POST /api/ai/correction` · `POST /api/translate` · `POST /api/maps/{route,places,reverse}` · authenticated `GET/POST/DELETE /api/addresses`, `POST /api/addresses/:id/corrections`, `GET /api/deliveries`, `PATCH /api/deliveries/:id/status`.

**Security:** keys stay server-side, zod validates every request, AI endpoints are rate-limited, upstream error details are never sent to clients, and Supabase RLS gives customers their own rows only. Agents see only addresses for deliveries assigned to them. Corrections go through a `SECURITY DEFINER` function that checks the assignment.

**Design & motion:** ivory, navy, champagne and silver tokens in `constants/theme.ts`, set in Inter. Motion uses Reanimated: staggered fade-in on entry, the mic pulse, a waveform driven by real metering where available, typewriter transcription, step-by-step AI progress, progressive route drawing, a draggable navigation sheet, an animated tab indicator, a stroke-drawn success check, skeletons and button press feedback. Every animation respects the OS **reduced-motion** setting.

---

## 6. Known limitations

- The mobile app stores data on-device for the single-device demo. The Supabase-backed endpoints are implemented, but the app has no sign-in screen yet, so it doesn’t call them.
- Live **two-way call** translation is shown as a translated message console (STT → translate → TTS per turn), not a streaming phone call.
- Public OSRM, Photon and OSM tile servers are for light use only. Set a Google key (or self-host) before real traffic.
- Pause/resume recording isn’t available in web browsers.
