# Wardrowbe — Native Self-Hosted Wardrobe Companion

Connect directly to your real self-hosted **Wardrowbe** FastAPI server over its official **`/api/v1/*`** REST API to browse wardrobe items, garment types, saved outfits, pairings, and wear analytics, log real garment wears, washes, and studio outfits with server persistence, and consult the on-demand **AI Outfit Planner**.

## What you can do today

- **Authenticated Wardrowbe FastAPI Connection**: Connect with your self-hosted Wardrowbe server URL and Bearer access token (or request a development session token when your server enables `DEV_MODE` via `/api/v1/auth/config` + `POST /api/v1/auth/sync`). The Electron main-process proxy verifies connectivity against `GET /api/v1/auth/session` and injects `Authorization: Bearer <token>` strictly for your allowlisted origin.
- **Browse Live Wardrobe Items, Categories, Outfits & Analytics**: Query `/api/v1/items`, `/api/v1/items/types`, `/api/v1/items/colors`, `/api/v1/outfits`, `/api/v1/pairings`, `/api/v1/analytics`, and `/api/v1/weather/current` directly from your Wardrowbe server with zero local mock seeding.
- **Log Real Wears, Washes & Studio Outfits**: Log individual garment wears (`POST /api/v1/items/{id}/wear`), log washes (`POST /api/v1/items/{id}/wash`), mark saved outfits worn today (`POST /api/v1/outfits/{id}/wear-today`), or compose and save new studio outfits (`POST /api/v1/outfits/studio`) through explicit confirmation enforced by the main-process proxy.
- **Advisory AI Outfit Planner**: Use Nimi's `stylist` text slot on demand to plan weather- and occasion-matched outfits, capsule travel lists, or under-worn garment pairings grounded in live Wardrowbe closet data. The assistant is strictly advisory and never mutates your server records automatically.

## Companion scope vs. full upstream server

- This Nimi app is a **lightweight native REST API v1 companion**, not a bundled PostgreSQL, Redis, arq worker, or `rembg` image-segmentation server. Garment photo uploads with background removal, automatic vision tagging, OIDC/ForwardAuth administration, and push notifications remain hosted on your self-hosted Wardrowbe Docker/Kubernetes instance.
- Startup is strictly disconnected — zero synthetic starter garments or outfits are generated locally.

## Setup and sign-in

- No Nimi sign-in is required to connect to your self-hosted Wardrowbe server and log wears or outfits.
- Connecting to Nimi PC is requested only on demand when invoking the **AI Outfit Planner** (`stylist` text slot).

## Data, credentials, and privacy

- **Token Protection**: Your Wardrowbe Bearer access token is encrypted with Electron `safeStorage` inside the Nimi Host profile (`wardrowbe-companion/connection.json`, atomic `0600` writes) and injected solely by the origin-allowlisted main-process proxy. When OS encryption is unavailable, the token stays in session-only memory and is never written in plaintext.
- **Revocation & Session Isolation**: Wardrobe items, outfits, and analytics stay in memory rather than unencrypted browser `localStorage` or `IndexedDB`. On disconnect, Nimi sign-out, access revocation (`snapshot.revoked`), or account switch (`view.viewKey` change), in-flight requests and AI streams abort immediately and active credentials and remote data are cleared.

## Limits and help

- Destructive deletions (`DELETE`) are blocked by the companion proxy by default; delete garments or outfits permanently in your Wardrowbe web UI.
- Adapted under the MIT License from [Anyesh/wardrowbe](https://github.com/Anyesh/wardrowbe). Report Nimi companion issues at [nimiplatform/wardrowbe](https://github.com/nimiplatform/wardrowbe/issues).
