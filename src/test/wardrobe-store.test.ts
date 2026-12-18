import { describe, expect, it } from 'vitest';
import { createStarterWardrobeState } from '@/domain/starter-data';
import {
  addItemToState,
  deleteItemFromState,
  loadWardrobeState,
  logItemWearInState,
  markItemWashedInState,
  parseWardrobeBackup,
  saveCapsuleToState,
  saveOutfitToState,
  saveWardrobeState,
  serializeWardrobeBackup,
  toggleCapsulePackedInState,
  wearOutfitInState,
} from '@/store/wardrobe-store';

describe('Wardrobe local store & outfit persistence', () => {
  it('adds items, logs wears, resets laundry, and persists via localStorage', () => {
    let state = createStarterWardrobeState(new Date('2026-04-10T12:00:00Z'));
    const initialCount = state.items.length;

    state = addItemToState(state, {
      id: 'item-linen-overshirt',
      name: 'Stone Linen Overshirt',
      type: 'shirt',
      subtype: 'camp-collar',
      brand: 'Atelier',
      primaryColor: 'beige',
      colors: ['beige'],
      material: 'linen',
      pattern: 'solid',
      formality: 'casual',
      fit: 'relaxed',
      seasons: ['spring', 'summer'],
      styles: ['minimalist'],
      purchasePrice: 110,
      favorite: false,
    });
    expect(state.items).toHaveLength(initialCount + 1);

    state = logItemWearInState(state, 'item-linen-overshirt', '2026-04-10');
    state = logItemWearInState(state, 'item-linen-overshirt', '2026-04-11');
    const worn = state.items.find((i) => i.id === 'item-linen-overshirt');
    expect(worn?.wearCount).toBe(2);
    expect(worn?.wearsSinceWash).toBe(2);
    expect(worn?.lastWornAt).toBe('2026-04-11');

    state = markItemWashedInState(state, 'item-linen-overshirt');
    expect(state.items.find((i) => i.id === 'item-linen-overshirt')?.wearsSinceWash).toBe(0);

    saveWardrobeState(state, window.localStorage);
    const reloaded = loadWardrobeState(window.localStorage);
    expect(reloaded.items.find((i) => i.id === 'item-linen-overshirt')?.wearCount).toBe(2);
  });

  it('saves outfits, logs wearing an outfit across all pieces, and cleans up deleted garments', () => {
    const base = createStarterWardrobeState(new Date('2026-04-10T12:00:00Z'));
    const beforeTrench = base.items.find((i) => i.id === 'item-trench-tan')!.wearCount;
    const beforeSweater = base.items.find((i) => i.id === 'item-sweater-charcoal')!.wearCount;

    const saved = saveOutfitToState(base, {
      name: 'Drizzle Studio Look',
      occasion: 'smart-casual',
      season: 'fall',
      itemIds: ['item-trench-tan', 'item-sweater-charcoal', 'non-existent-id'],
      source: 'ai-stylist',
    });

    expect(saved.outfit.itemIds).toEqual(['item-trench-tan', 'item-sweater-charcoal']);

    const afterWear = wearOutfitInState(saved.state, saved.outfit.id, '2026-04-10', 'Client coffee');
    expect(afterWear.items.find((i) => i.id === 'item-trench-tan')?.wearCount).toBe(beforeTrench + 1);
    expect(afterWear.items.find((i) => i.id === 'item-sweater-charcoal')?.wearCount).toBe(beforeSweater + 1);
    expect(afterWear.outfits.find((o) => o.id === saved.outfit.id)?.wearCount).toBe(1);
    expect(afterWear.wearLogs[0]?.outfitId).toBe(saved.outfit.id);

    const afterDelete = deleteItemFromState(afterWear, 'item-trench-tan');
    expect(afterDelete.outfits.find((o) => o.id === saved.outfit.id)?.itemIds).toEqual(['item-sweater-charcoal']);
  });

  it('tracks capsule packing state and round-trips JSON backups cleanly', () => {
    const base = createStarterWardrobeState(new Date('2026-04-10T12:00:00Z'));
    const saved = saveCapsuleToState(base, {
      name: 'Tokyo 4-Day',
      destination: 'Tokyo',
      days: 4,
      climate: '15°C mild',
      itemIds: ['item-trench-tan', 'item-tee-cream'],
      outfitIdeas: ['Day 1: Trench + Tee'],
      source: 'ai-stylist',
    });

    const packed = toggleCapsulePackedInState(saved.state, saved.capsule.id, 'item-trench-tan');
    expect(packed.capsules[0]?.packedItemIds).toEqual(['item-trench-tan']);

    const json = serializeWardrobeBackup(packed);
    const parsed = parseWardrobeBackup(JSON.parse(json));
    expect(parsed.capsules[0]?.packedItemIds).toEqual(['item-trench-tan']);
    expect(parsed.items).toHaveLength(packed.items.length);
  });
});
