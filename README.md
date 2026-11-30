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
cd mobile  && npm run check:digipin    # India Post reference vectors
cd mobile  && npm run check:matching   # every demo call must rank its order first
cd backend && npm run typecheck

# End-to-end (headless Chrome/Edge against the Expo web build on :8081)
cd tools/e2e && npm install && CHROME_PATH="/path/to/chrome" npm run partner
```

---

## 2. API keys & configuration

All secrets go in **`backend/.env`** — none in the app.

| Key | Enables | Without it |
|---|---|---|
| `SARVAM_API_KEY` | Speech-to-text (Indian languages) and translation | Typed transcript, or a labelled **simulated call** |
| `OPENAI_API_KEY` | Whisper speech-to-text (alternative) | — |
| `GEMINI_API_KEY` (+ `GEMINI_MODEL`) | AI extraction, AI ranking of customer matches (`/api/ai/match`), correction merging, fallback translation | On-device parser and on-device matching engine |
| `GOOGLE_MAPS_API_KEY` | Routes API (two-wheeler), Places, Geocoding + Address Descriptors | OpenStreetMap: OSRM routing + Photon search |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | Partner data endpoints (orders, calls, memory, corrections) | Data stays on the device |

**Supabase:** run `supabase/migrations/20261129000000_liveroute_init.sql`. The backend forwards each partner’s JWT so **RLS** decides access: partners see only their own orders and calls, and only the address memory for doors they’re currently delivering to (or delivered to in the last 24 h). Memory changes only through `apply_memory_correction`, which checks the order belongs to the caller.

**Platform integrations:** LiveRoute cannot read Swiggy/Zomato orders without an authorised partner integration. Every platform currently uses the **demo adapter** (`mobile/src/services/platforms/adapter.ts`), clearly labelled in the UI. A real adapter implements the same `PlatformAdapter` interface.

---

## 3. Real vs demo

Every AI / speech / map result shows a **source badge** (Gemini, Sarvam, On-device parser, OpenStreetMap, **Demo**).

| Feature | Real | Demo fallback (labelled) |
|---|---|---|
| Call capture | Phone microphone via expo-audio while the call is on speaker, behind a consent checklist | **Simulated calls** (sample conversations per platform) |
| Speech-to-text | Sarvam / Whisper via backend | “Speech-to-text not configured” → type or use a simulated call. Live (streaming) transcription isn’t implemented; the transcript appears after capture stops. |
| Address extraction | Gemini (validated JSON) | On-device multilingual parser: landmarks, streets, turns, gate/building/visual clues, floor. Never invents details. |
| **Customer matching** | On-device engine + Gemini re-ranking when configured | On-device engine only |
| Orders | — (needs platform authorisation) | Demo adapter orders for Swiggy, Zomato, Other |
| Routes | Google Routes / OSRM road geometry | No line is drawn if routing fails |
| DIGIPIN | India Post’s official algorithm (verified against published vectors) | — |
| Rider position | Live GPS | **Demo ride** along the real route |

### How matching works

`mobile/src/services/matching/matchOrders.ts` scores each **active order on the selected platform** with independent, explainable signals:

| Signal | Compares | Weight |
|---|---|---|
| Landmark | Spoken landmarks vs order landmarks, instructions, address and address memory (synonyms: medical ≈ pharmacy ≈ chemist, mandir ≈ temple…) | 0.32 |
| Visual | Gate/house colour + object; a different colour is a **contradiction** | 0.22 |
| Direction | First turn vs memory/instructions | 0.16 |
| Locality | Locality words the caller used | 0.12 |
| Building | Apartment vs house | 0.07 |
| Street | Street names in the address | 0.06 |
| Proximity | Distance from the partner (GPS) | 0.05 |

A signal only counts when both sides have information — missing data is never agreement. Results flag **ambiguous** (top two within 0.10) and **low confidence** (best < 0.35). The partner must always select and confirm; LiveRoute never auto-picks.

---

## 4. Demo script

1. **Platform** — onboarding → select **Swiggy** (dashboard shows Swiggy orders).
2. **Find customer** — Find Customer tab → toggle *Customer agreed to be recorded* → record (or tap *Simulated calls → Hinglish · medical shop, blue gate*) → **Find matching order**.
3. **Match** — review extracted clues (editable; *Re-run matching* after edits) → ranked customers with match %, clues and explanation → select **Priya S. #48213** → **Confirm customer & navigate**.
4. **Navigate** — *Start ride* → ask *“Agla turn kidhar hai?”* → *Skip to arrival zone* → arrival → **Confirm delivery**.
5. **Teach** — *Record feedback* → *Type instead* → *Insert demo sample* → review previous vs updated → **Save correction** → *Open address memory* (version, history).
6. **Memory in matching** — Find Customer → *Telugu · Shiv temple lane* → Ananya’s order matches via **address memory** even though the order itself has no landmark.
7. **Switch platform** — Profile → Delivery platform → **Zomato**.

---

## 5. Architecture

```
mobile/src
├── app/
│   ├── index · onboarding · platform · match · corrections · translate · settings/help
│   ├── (tabs)/          home · orders · find · history · profile
│   ├── order/[id]  navigate/[id]  arrival/[id]  complete/[id]  correction/[id]
│   └── memory/          index · [id]
├── components/          common (design system) · voice · maps (native + .web) · navigation · cards
├── services/
│   ├── platforms/       platform adapters (demo)
│   ├── matching/        active-order matching engine (+ AI re-rank)
│   ├── memory/          address keys, memory lookup, best directions per order
│   ├── ai/ speech/ maps/ translation/ digipin/ assistant/ storage/ api/
├── contexts/            App (partner settings, platform) · Data (orders, memory, corrections, calls) · Call · Toast
└── hooks/ constants/ types/ utils/ data/demo.ts
backend/src
├── routes/ · controllers/core.ts (speech, AI, match, translate, maps) · controllers/data.ts (Supabase)
└── services/ (gemini, speech, translation, maps, schemas) · middleware/ (errors, auth) · config/
```

**API:** `GET /api/health` · `POST /api/speech/transcribe` · `POST /api/ai/extract` · `POST /api/ai/match` · `POST /api/ai/correction` · `POST /api/translate` · `POST /api/maps/{route,places,reverse}` · authenticated: `GET /api/orders`, `PATCH /api/orders/:id/status`, `POST /api/orders/:id/confirm-call`, `POST /api/orders/:id/corrections`, `POST /api/calls`, `GET /api/memories`.

---

## 6. Known limitations

- **No platform access yet.** Orders come from the labelled demo adapter until an authorised Swiggy/Zomato integration exists.
- **Call capture uses the microphone on speaker**, after the partner confirms consent. LiveRoute does not intercept or record calls by itself; iOS/Android don’t allow apps to tap another app’s call audio.
- The app stores data on-device; the Supabase endpoints exist but the app has no partner sign-in yet, so it doesn’t call them.
- Translation without a key covers only the demo phrasebook.
- Public OSRM, Photon and OSM tile servers are for light use; use a Google key (or self-host) for real traffic.
- Platform monograms are used instead of official logos (trademarks).
