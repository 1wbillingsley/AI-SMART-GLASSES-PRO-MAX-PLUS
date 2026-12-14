# EYEVUE Companion

An iPhone-first companion for EYEVUE CY03-71AA glasses (device type TK80121,
hardware V2, firmware/Bluetooth V1.5.7, companion version 3.3.8).

## What is implemented

- Native BLE scan, explicit connect/disconnect, and user-triggered reconnect to
  the last device on this phone.
- Battery read from Bluetooth service `180F`, characteristic `2A19`.
- Raw session diagnostics for advertisements and notifications from service
  `0000AA12-0000-1000-8000-00805F9B34FB`, including AA14 replies and AA15 image
  data. Logs stay in the current app session and can be cleared.
- AA13 packet encoder with the `AC 55` header, little-endian body length, and
  `(instruction + data) & 0xFF` checksum.
- Waze online-traffic handoff and Organic Maps handoff. The app does not inspect,
  alter, or download Organic Maps data. Your existing USA, Barbados, and Canada
  downloads remain managed by Organic Maps.
- Explicit consent controls for cloud AI, photo analysis, and voice. Settings
  are stored locally; RoadGuardian credentials use iOS Keychain through Secure
  Store.
- Express endpoints for OpenAI chat, translation, user-selected photo analysis,
  ElevenLabs speech, and provider configuration status.
- PostgreSQL-ready Drizzle schema and SQL migration.

## Hardware compatibility and test status

The exact TK80121 CY03-71AA unit has not been connected or tested here. Treat the
AA12/AA13/AA14/AA15 packet interpretation as **unverified** until it is confirmed
on that exact hardware. The length field currently counts instruction, data,
and checksum bytes; verify that detail against the supplied device protocol
before entering a camera-test instruction.

The app sends no BLE command automatically. A camera test is unavailable until
you enter the documented instruction/data bytes in Settings and then confirm
the send in a second prompt. Do not enter a firmware, DFU, reset, or destructive
command. Those controls are not present in the app.

BLE requires a cloud-built native iOS app. The browser preview and Expo Go do
not include the BLE native module and are not hardware tests.

## Local development

Use pnpm from the repository root:

```sh
pnpm install
pnpm --filter @workspace/api-spec run codegen
pnpm --filter @workspace/eyevue-companion run typecheck
pnpm --filter @workspace/eyevue-companion run test
pnpm --filter @workspace/api-server run typecheck
pnpm run typecheck
```

The Replit preview starts through the configured `artifacts/eyevue-companion:
expo` workflow. QR preview is useful for the UI only. BLE needs an iOS binary
containing `react-native-ble-plx`.

## Render API setup

1. Create a Render Web Service from this repository and use the included
   `render.yaml` blueprint, or set the build and start commands from that file.
   The blueprint pins its API runtime to Node.js 22.24.0.
2. Set `OPENAI_API_KEY`, `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID`, and a
   PostgreSQL `DATABASE_URL` in Render's private environment settings. Never
   put provider keys in the app or a checked-in file.
3. `OPENAI_MODEL` defaults to `gpt-6.1-sol`, selected as the current general
   OpenAI text model for this app. `ELEVENLABS_MODEL_ID` defaults to
   `eleven_multilingual_v2`.
4. The server health endpoint is `GET /api/healthz`; `GET /api/companion/status`
   reports provider configuration without returning credentials.
5. Set the API origin in the app's Settings to the HTTPS origin Render gives
   you. It must not include `/api` at the end. The app stores it on-device.
6. Apply `lib/db/migrations/0001_companion.sql` to the PostgreSQL database when
   you choose to enable database storage. The current app stores preferences
   locally and does not upload BLE logs or photos except when you explicitly
   enable consent and request the corresponding cloud action.

Copy `.env.example` only as a names-and-shapes reference. Replace placeholders
in the hosting provider's secret manager, not in Git. RoadGuardian intentionally
has no default URL, route, or request shape. Enter the exact endpoint and method
provided by RoadGuardian in Settings; a test displays the real HTTP result and
never reports a fabricated success.

## iPhone cloud build and TestFlight

You do not need a Mac or Xcode for the cloud build. Replit's Publish flow uses
Expo's remote build service for iOS; start the iOS build from Publish after the
API origin is configured. Apple signing and App Store Connect upload require an
Apple Developer Program account. Replit configures the signing certificate and
provisioning profile in that flow. After upload, install the private beta
through TestFlight. This does not publish the app publicly; App Store review is
separate.

Before the first Apple build, confirm that `com.eyevue.companion` is an
identifier you control. If it is already registered, replace it with your own
unique reverse-domain identifier before the first build.

Before distributing, build and test on the exact CY03-71AA glasses. Confirm
discovery names, battery behavior, AA14/AA15 notification permissions, frame
length semantics, camera-test instruction, reconnect stability, and background
behavior. No hardware result is claimed by this project.
