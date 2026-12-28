# SWD 2.9.7 · Web preview

This is the existing TMD web v2 codebase adapted for SWD. Run npm ci, npm run build and npm start with Node 24.24.0. For development use npm run dev. The worker serves shell.html through app/route.ts. The /net endpoints require the server. The static client directory alone cannot run the complete app.

No account binding, production credentials or repository permissions are present. A portable build works without .openai/hosting.json. A managed build still needs the owner's authentic hosting configuration. Keep the original site address and audience. Use a private test environment until ownership is confirmed.

The last official Android download is TMD 2.9.6. Keep it until the owner signs and verifies the successor. The Android preview uses a separate identity. Preserve the TMD-QR.png destination and WhatsApp entry point unless the owner changes the public address.

The Android project, tests and issue generator are in the full project package. The web client reads public/bulletin.json on opening Seasonal. Rebuild using a verified feed from ops/collect.cjs. Preserve older records. The bundled 2027 calendar, JAN rainfall update and 2012–2026 replays work independently of the live weather feeds.
