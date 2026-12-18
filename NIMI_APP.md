# Wardrowbe

Organize your digital closet, track wears and laundry cycles, plan outfits and travel capsules, and measure cost-per-wear (CPW) — completely offline in your browser, with an on-demand **AI Stylist** powered by your Nimi Runtime.

## First Step

Open Wardrowbe to browse the curated starter wardrobe immediately — no account or server setup is required.

1. Click **+1 Wear** on any garment card (or add your own garment with **Add Garment**) to update wear counts, laundry reminders, and Cost-Per-Wear analytics right away.
2. Switch between **Wardrobe**, **Lookbook**, **Wear Log**, and **Analytics** to inspect saved outfits, log what you wore on any calendar day, and spot high cost-per-wear pieces.
3. Click **AI Stylist** in the top bar to build an outfit for a specific weather or occasion (for example, *"Rainy 14°C client coffee meeting"*), assemble a carry-on trip capsule, or audit underutilized items — then save the generated look directly into your Lookbook in one click.

## Setup & AI Configuration

- **Offline closet features** (cataloging garments, uploading local photos, tracking wears, logging calendar entries, managing wash intervals, computing CPW, and exporting/importing JSON backups) work immediately with no sign-in.
- **AI Stylist** uses your Nimi Runtime `stylist` (`text.generate`) model slot on demand. If you are not connected to Nimi or have not chosen a model yet, clicking **Style Outfit**, **Build Capsule**, or **Audit Closet** opens Nimi Center so you can connect and pick a local or cloud text model.

## Data & Privacy

- Your wardrobe catalog, saved outfits, travel capsules, and wear logs stay locally in your browser storage (`localStorage`), and any optional garment photos you upload stay locally in your browser (`IndexedDB`).
- Use **Export / Import** in the header to back up or move your wardrobe as a portable JSON file.
- When you run an AI Stylist request, Wardrowbe sends a compact text summary of your current wardrobe items (names, types, colors, materials, seasons, formality, and wear/CPW counts — never raw photos) to the model configured in your `stylist` slot via Nimi Runtime.

## Limitations

- Wardrobe data is stored per browser/device profile unless you export and import a JSON backup manually.
- Automatic background removal, server-side push notifications, and multi-user household accounts from the upstream self-hosted Docker edition are not included in this local-first carrier.

## Help & Upstream Project

- Report issues or request improvements: https://github.com/nimiplatform/wardrowbe/issues
- Adapted from the MIT-licensed upstream Wardrowbe project: https://github.com/Anyesh/wardrowbe
