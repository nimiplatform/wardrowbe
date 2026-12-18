import type { WardrobeItem, WardrobeState } from './types';
import {
  CLOTHING_COLORS,
  ITEM_ROLE,
  SEASON_VALUES,
  roleToCategoryBucket,
  type ClothingColorValue,
  type SeasonValue,
  type WardrobeCategoryBucket,
} from './vocabulary';

/**
 * Default number of wears before a garment should be washed/cleaned.
 * Returns 0 for items that do not follow laundry cycles (shoes, bags, watches, belts).
 */
export function defaultWashInterval(type: WardrobeItem['type']): number {
  const role = ITEM_ROLE[type];
  if (role === 'footwear' || role === 'accessory' || role === 'neckwear') {
    return type === 'scarf' || type === 'hat' ? 8 : 0;
  }
  if (role === 'socks' || role === 'legwear') return 1;
  if (type === 't-shirt' || type === 'tank-top' || type === 'camisole' || type === 'bodysuit' || type === 'shirt' || type === 'blouse' || type === 'polo') {
    return 2;
  }
  if (type === 'jeans') return 10;
  if (type === 'jacket' || type === 'coat' || type === 'blazer' || type === 'suit' || type === 'poncho') {
    return 15;
  }
  if (type === 'sweater' || type === 'cardigan' || type === 'hoodie' || type === 'sweatshirt' || type === 'vest') {
    return 5;
  }
  return 3;
}

export function effectiveWashInterval(item: Pick<WardrobeItem, 'type' | 'washInterval'>): number {
  if (typeof item.washInterval === 'number' && Number.isFinite(item.washInterval) && item.washInterval >= 0) {
    return Math.floor(item.washInterval);
  }
  return defaultWashInterval(item.type);
}

export function itemNeedsWash(item: Pick<WardrobeItem, 'type' | 'wearsSinceWash' | 'washInterval'>): boolean {
  const interval = effectiveWashInterval(item);
  if (interval <= 0) return false;
  return item.wearsSinceWash >= interval;
}

/**
 * Exact cost-per-wear for a worn garment. Returns null when price is missing/non-positive or wearCount === 0.
 */
export function calculateExactCpw(item: Pick<WardrobeItem, 'purchasePrice' | 'wearCount'>): number | null {
  if (typeof item.purchasePrice !== 'number' || !Number.isFinite(item.purchasePrice) || item.purchasePrice <= 0) {
    return null;
  }
  if (item.wearCount <= 0) return null;
  return Number((item.purchasePrice / item.wearCount).toFixed(2));
}

/**
 * Projected/effective CPW used for ranking underutilized pieces:
 * treats 0 wears as dividing by 1 (full purchase price still unamortized).
 */
export function calculateEffectiveCpw(item: Pick<WardrobeItem, 'purchasePrice' | 'wearCount'>): number | null {
  if (typeof item.purchasePrice !== 'number' || !Number.isFinite(item.purchasePrice) || item.purchasePrice <= 0) {
    return null;
  }
  return Number((item.purchasePrice / Math.max(1, item.wearCount)).toFixed(2));
}

export function isUnderutilizedItem(item: Pick<WardrobeItem, 'purchasePrice' | 'wearCount'>): boolean {
  const effective = calculateEffectiveCpw(item);
  if (item.wearCount <= 2) return true;
  if (effective !== null && effective >= 35) return true;
  return false;
}

export function formatCurrency(amount: number, currency = 'USD'): string {
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: amount >= 100 ? 0 : 2,
      minimumFractionDigits: amount >= 100 ? 0 : 2,
    }).format(amount);
  } catch {
    return `$${amount.toFixed(2)}`;
  }
}

export interface ColorBreakdownEntry {
  color: ClothingColorValue;
  count: number;
  percentage: number;
}

export interface CategoryBreakdownEntry {
  bucket: Exclude<WardrobeCategoryBucket, 'all'>;
  count: number;
  totalValue: number;
  totalWears: number;
}

export interface SeasonCoverageEntry {
  season: SeasonValue;
  count: number;
}

export interface WardrobeAnalytics {
  totalItems: number;
  totalValue: number;
  totalWears: number;
  averageCpw: number | null;
  utilizationRate: number;
  unwornCount: number;
  laundryCount: number;
  favoriteCount: number;
  workhorseItems: WardrobeItem[];
  underutilizedItems: WardrobeItem[];
  colorBreakdown: ColorBreakdownEntry[];
  categoryBreakdown: CategoryBreakdownEntry[];
  seasonCoverage: SeasonCoverageEntry[];
}

export function computeWardrobeAnalytics(state: WardrobeState): WardrobeAnalytics {
  const active = state.items.filter((item) => !item.archived);
  const totalItems = active.length;
  const totalValue = active.reduce((sum, item) => sum + (item.purchasePrice && item.purchasePrice > 0 ? item.purchasePrice : 0), 0);
  const totalWears = active.reduce((sum, item) => sum + Math.max(0, item.wearCount), 0);
  const pricedWears = active.reduce(
    (sum, item) => sum + (item.purchasePrice && item.purchasePrice > 0 ? Math.max(0, item.wearCount) : 0),
    0,
  );
  const averageCpw = totalValue > 0 && pricedWears > 0 ? Number((totalValue / pricedWears).toFixed(2)) : null;

  const wornItemsCount = active.filter((item) => item.wearCount > 0).length;
  const utilizationRate = totalItems > 0 ? Math.round((wornItemsCount / totalItems) * 100) : 0;
  const unwornCount = active.filter((item) => item.wearCount === 0).length;
  const laundryCount = active.filter((item) => itemNeedsWash(item)).length;
  const favoriteCount = active.filter((item) => item.favorite).length;

  const workhorseItems = [...active]
    .filter((item) => item.wearCount > 0)
    .sort((a, b) => {
      const cpwA = calculateExactCpw(a) ?? Number.POSITIVE_INFINITY;
      const cpwB = calculateExactCpw(b) ?? Number.POSITIVE_INFINITY;
      if (cpwA !== cpwB) return cpwA - cpwB;
      return b.wearCount - a.wearCount;
    })
    .slice(0, 5);

  const underutilizedItems = [...active]
    .sort((a, b) => {
      const effA = calculateEffectiveCpw(a) ?? -1;
      const effB = calculateEffectiveCpw(b) ?? -1;
      if (effB !== effA) return effB - effA;
      return a.wearCount - b.wearCount;
    })
    .slice(0, 5);

  const colorCounts = new Map<ClothingColorValue, number>();
  for (const item of active) {
    colorCounts.set(item.primaryColor, (colorCounts.get(item.primaryColor) ?? 0) + 1);
  }
  const colorBreakdown: ColorBreakdownEntry[] = CLOTHING_COLORS
    .map((entry) => {
      const count = colorCounts.get(entry.value) ?? 0;
      return {
        color: entry.value,
        count,
        percentage: totalItems > 0 ? Number(((count / totalItems) * 100).toFixed(1)) : 0,
      };
    })
    .filter((entry) => entry.count > 0)
    .sort((a, b) => b.count - a.count);

  const bucketMap = new Map<Exclude<WardrobeCategoryBucket, 'all'>, CategoryBreakdownEntry>();
  for (const item of active) {
    const bucket = roleToCategoryBucket(item.type);
    const existing = bucketMap.get(bucket) ?? { bucket, count: 0, totalValue: 0, totalWears: 0 };
    existing.count += 1;
    existing.totalValue += item.purchasePrice ?? 0;
    existing.totalWears += item.wearCount;
    bucketMap.set(bucket, existing);
  }
  const categoryBreakdown = [...bucketMap.values()].sort((a, b) => b.count - a.count);

  const seasonCoverage: SeasonCoverageEntry[] = SEASON_VALUES.map((season) => ({
    season,
    count: active.filter((item) => item.seasons.includes(season) || item.seasons.includes('all-season')).length,
  }));

  return {
    totalItems,
    totalValue: Number(totalValue.toFixed(2)),
    totalWears,
    averageCpw,
    utilizationRate,
    unwornCount,
    laundryCount,
    favoriteCount,
    workhorseItems,
    underutilizedItems,
    colorBreakdown,
    categoryBreakdown,
    seasonCoverage,
  };
}

export function getTodayIsoDate(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function shiftIsoDate(daysOffset: number, base = new Date()): string {
  const shifted = new Date(base.getFullYear(), base.getMonth(), base.getDate() + daysOffset);
  return getTodayIsoDate(shifted);
}
