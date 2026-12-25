# Release Notes — Wardrowbe 1.2.2

- Delivered Wardrowbe Companion (adapted from `Anyesh/wardrowbe`, MIT) as a Nimi Native Desktop client (`windows-x86_64`, `macos-aarch64`) connecting directly to self-hosted Wardrowbe FastAPI servers over `/api/v1/*` with zero local mock seeding.
- Protected Bearer access tokens via Electron `safeStorage` (atomic `0600` writes, session-only memory fallback) inside an origin-allowlisted main-process proxy supporting live wardrobe items, categories, saved outfits, pairings, wear analytics, weather, explicitly confirmed wear/wash/studio-outfit logging, and fail-closed blocking of destructive `DELETE` calls.
- Adopted Nimi App Shell 0.28.0, SDK 0.27.1, Kit 0.27.0, and App Tools 0.18.1 with canonical `snapshot.revoked` and per-view `snapshot.view.viewKey` isolation and an advisory on-demand **AI Outfit Planner** (`stylist` slot) grounded in live closet data.
- Version bumped from `1.2.0` to `1.2.1` for the Nimi Desktop release to avoid colliding with the existing upstream `v1.2.0` Git tag.
- Release 1.2.2: configured dedicated Apple Silicon macOS build workflow and upgraded `@nimiplatform/app-tools` to `0.18.4` for dual-platform desktop packaging.
