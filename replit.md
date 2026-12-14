# EYEVUE Companion

Native iPhone companion app for CY03-71AA smart glasses, with BLE diagnostics, navigation handoff, consent-gated AI services, and a configurable backend.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080 in the configured Replit workflow; preview path `/api`)
- `pnpm --filter @workspace/eyevue-companion run dev` — run the Expo preview
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- API environment: `OPENAI_API_KEY`, `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID`, and optional `DATABASE_URL`; use private environment settings, never source files
- Render runtime: Node.js 22.24.0, configured in `render.yaml`

## Stack

- pnpm workspaces, Node.js 24 development runtime, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (ESM API bundle)
- Mobile: Expo SDK 58, React Native, Expo Router, `react-native-ble-plx`

## Where things live

- `artifacts/eyevue-companion/` — Expo app, screens, BLE adapter, packet/navigation utilities, and README
- `artifacts/api-server/` — Express API and companion AI/voice routes
- `lib/api-spec/openapi.yaml` — API contract source for generated client and validation
- `lib/db/src/schema/` and `lib/db/migrations/` — Drizzle schema and SQL migration
- `render.yaml` and `.env.example` — Render service setup and variable names without real credentials

## Architecture decisions

- BLE commands are user-triggered only; camera-test bytes must be entered and confirmed, and destructive/DFU controls are excluded.
- AA12 framing and packet length semantics remain unverified until tested with the exact TK80121 CY03-71AA glasses.
- The app hands off to installed Waze and Organic Maps; it never manages or downloads the user's maps.
- OpenAI and ElevenLabs credentials stay on the API server. RoadGuardian has no invented URL or request contract.
- PostgreSQL schema is ready, but preferences stay on-device and the app does not currently persist companion data to PostgreSQL.

## Product

The app scans and connects to the glasses, reads battery status, logs raw BLE events, hands destinations to Waze or Organic Maps, and offers consent-controlled chat, translation, photo analysis, and voice. It includes a configurable RoadGuardian connector and Render-ready API.

## User preferences

- Preserve the user's Organic Maps downloads for the USA, Barbados, and Canada; do not download or duplicate maps.
- Do not send BLE commands automatically. Only offer explicit, user-confirmed safe camera tests.
- Never expose firmware update, DFU, factory-reset, or other destructive controls.
- Clearly separate software implemented here from functions that need exact-device testing.

## Gotchas

- Expo Go and the browser preview do not include the native BLE module; use a cloud-built iOS binary for hardware tests.
- Confirm the `com.eyevue.companion` bundle identifier is available or replace it with an identifier the user controls before the first Apple build.
- The documented packet framing and sample bytes are not verified against the user's exact glasses; do not send sample packets.
- API provider status reports configuration only. A configured variable is not proof that a third-party service is reachable.
- Apple signing and TestFlight distribution require the user's Apple Developer Program account.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
- See `artifacts/eyevue-companion/README.md` for setup, consent, hardware-test, Render, and cloud-build guidance
