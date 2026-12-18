import { describe, expect, it } from 'vitest';
import {
  calculateEffectiveCpw,
  calculateExactCpw,
  computeWardrobeAnalytics,
  itemNeedsWash,
} from '@/domain/analytics';
import { createStarterWardrobeState } from '@/domain/starter-data';
import { colorSwatch, normalizeColor } from '@/domain/vocabulary';

describe('Wardrobe CPW math & domain vocabulary', () => {
  it('computes exact and effective CPW accurately across edge cases', () => {
    expect(calculateExactCpw({ purchasePrice: 200, wearCount: 8 })).toBe(25);
    expect(calculateExactCpw({ purchasePrice: 210, wearCount: 0 })).toBeNull();
    expect(calculateExactCpw({ purchasePrice: undefined, wearCount: 10 })).toBeNull();

    expect(calculateEffectiveCpw({ purchasePrice: 210, wearCount: 0 })).toBe(210);
    expect(calculateEffectiveCpw({ purchasePrice: 210, wearCount: 1 })).toBe(210);
    expect(calculateEffectiveCpw({ purchasePrice: 155, wearCount: 52 })).toBe(2.98);
    expect(calculateEffectiveCpw({ purchasePrice: 0, wearCount: 5 })).toBeNull();
  });

  it('evaluates wash intervals by garment category and overrides', () => {
    expect(itemNeedsWash({ type: 'shirt', wearsSinceWash: 2 })).toBe(true);
    expect(itemNeedsWash({ type: 'shirt', wearsSinceWash: 1 })).toBe(false);
    expect(itemNeedsWash({ type: 'boots', wearsSinceWash: 12 })).toBe(false);
    expect(itemNeedsWash({ type: 'sweater', wearsSinceWash: 3, washInterval: 3 })).toBe(true);
    expect(itemNeedsWash({ type: 'jeans', wearsSinceWash: 7, washInterval: 10 })).toBe(false);
  });

  it('normalizes upstream Wardrowbe color aliases and swatches', () => {
    expect(normalizeColor('Camel')).toBe('tan');
    expect(normalizeColor('Charcoal')).toBe('gray');
    expect(normalizeColor('Sky Blue')).toBe('light-blue');
    expect(normalizeColor('Ivory')).toBe('cream');
    expect(colorSwatch('burgundy')).toBe('#722F37');
    expect(colorSwatch('navy')).toBe('#1B2A4A');
  });

  it('computes starter wardrobe analytics and highlights underutilized pieces', () => {
    const state = createStarterWardrobeState(new Date('2026-04-10T12:00:00Z'));
    const analytics = computeWardrobeAnalytics(state);

    expect(analytics.totalItems).toBe(14);
    expect(analytics.totalValue).toBeGreaterThan(2000);
    expect(analytics.averageCpw).not.toBeNull();
    expect(analytics.utilizationRate).toBe(100);
    expect(analytics.laundryCount).toBe(1); // Crisp Cotton Oxford Shirt has 2/2 wears since wash

    // Lowest CPW workhorse should be Supima Tee ($42 / 44 wears = $0.95/wear)
    expect(analytics.workhorseItems[0]?.id).toBe('item-tee-cream');
    // Highest CPW underutilized should be Burgundy Silk Midi Dress ($210/1 = $210) or Brushed Wool Overcoat ($360/2 = $180)
    expect(analytics.underutilizedItems[0]?.id).toBe('item-dress-burgundy');
    expect(analytics.underutilizedItems[1]?.id).toBe('item-coat-camel');
  });
});
