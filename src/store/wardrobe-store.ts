import { getTodayIsoDate } from '@/domain/analytics';
import { createStarterWardrobeState } from '@/domain/starter-data';
import type {
  OutfitSource,
  SavedOutfit,
  TripCapsule,
  WardrobeItem,
  WardrobeState,
  WearLogEntry,
} from '@/domain/types';
import {
  CLOTHING_TYPE_VALUES,
  FIT_VALUES,
  FORMALITY_VALUES,
  MATERIAL_VALUES,
  OCCASION_VALUES,
  PATTERN_VALUES,
  SEASON_VALUES,
  normalizeColor,
  type ClothingColorValue,
  type ClothingTypeValue,
  type FitValue,
  type FormalityValue,
  type MaterialValue,
  type OccasionValue,
  type PatternValue,
  type SeasonValue,
} from '@/domain/vocabulary';

export const WARDROBE_STORAGE_KEY = 'wardrowbe.local.v1';

const TYPE_SET = new Set<string>(CLOTHING_TYPE_VALUES);
const MATERIAL_SET = new Set<string>(MATERIAL_VALUES);
const PATTERN_SET = new Set<string>(PATTERN_VALUES);
const FORMALITY_SET = new Set<string>(FORMALITY_VALUES);
const FIT_SET = new Set<string>(FIT_VALUES);
const SEASON_SET = new Set<string>(SEASON_VALUES);
const OCCASION_SET = new Set<string>(OCCASION_VALUES);

export function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function sanitizeItem(raw: unknown): WardrobeItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : createId('item');
  const name = typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim() : 'Untitled Garment';
  const type: ClothingTypeValue =
    typeof obj.type === 'string' && TYPE_SET.has(obj.type) ? (obj.type as ClothingTypeValue) : 'shirt';
  const primaryColor: ClothingColorValue =
    (typeof obj.primaryColor === 'string' ? normalizeColor(obj.primaryColor) : null) ?? 'black';
  const rawColors = Array.isArray(obj.colors) ? obj.colors : [primaryColor];
  const colors = [...new Set(
    rawColors
      .map((c) => (typeof c === 'string' ? normalizeColor(c) : null))
      .filter((c): c is ClothingColorValue => c !== null),
  )];
  if (!colors.includes(primaryColor)) colors.unshift(primaryColor);

  const material: MaterialValue =
    typeof obj.material === 'string' && MATERIAL_SET.has(obj.material) ? (obj.material as MaterialValue) : 'cotton';
  const pattern: PatternValue =
    typeof obj.pattern === 'string' && PATTERN_SET.has(obj.pattern) ? (obj.pattern as PatternValue) : 'solid';
  const formality: FormalityValue =
    typeof obj.formality === 'string' && FORMALITY_SET.has(obj.formality) ? (obj.formality as FormalityValue) : 'casual';
  const fit: FitValue =
    typeof obj.fit === 'string' && FIT_SET.has(obj.fit) ? (obj.fit as FitValue) : 'regular';
  const seasons = Array.isArray(obj.seasons)
    ? obj.seasons.filter((s): s is SeasonValue => typeof s === 'string' && SEASON_SET.has(s))
    : [];

  return {
    id,
    name,
    type,
    subtype: typeof obj.subtype === 'string' && obj.subtype.trim() ? obj.subtype.trim() : undefined,
    brand: typeof obj.brand === 'string' && obj.brand.trim() ? obj.brand.trim() : undefined,
    primaryColor,
    colors,
    material,
    pattern,
    formality,
    fit,
    seasons: seasons.length > 0 ? seasons : ['all-season'],
    styles: Array.isArray(obj.styles) ? obj.styles.filter((s): s is WardrobeItem['styles'][number] => typeof s === 'string') : ['classic'],
    purchasePrice:
      typeof obj.purchasePrice === 'number' && Number.isFinite(obj.purchasePrice) && obj.purchasePrice >= 0
        ? obj.purchasePrice
        : undefined,
    purchaseDate: typeof obj.purchaseDate === 'string' && obj.purchaseDate.trim() ? obj.purchaseDate.trim() : undefined,
    wearCount: typeof obj.wearCount === 'number' && Number.isFinite(obj.wearCount) && obj.wearCount >= 0 ? Math.floor(obj.wearCount) : 0,
    lastWornAt: typeof obj.lastWornAt === 'string' && obj.lastWornAt.trim() ? obj.lastWornAt.trim() : undefined,
    wearsSinceWash:
      typeof obj.wearsSinceWash === 'number' && Number.isFinite(obj.wearsSinceWash) && obj.wearsSinceWash >= 0
        ? Math.floor(obj.wearsSinceWash)
        : 0,
    washInterval:
      typeof obj.washInterval === 'number' && Number.isFinite(obj.washInterval) && obj.washInterval >= 0
        ? Math.floor(obj.washInterval)
        : undefined,
    favorite: Boolean(obj.favorite),
    notes: typeof obj.notes === 'string' && obj.notes.trim() ? obj.notes.trim() : undefined,
    photoId: typeof obj.photoId === 'string' && obj.photoId.trim() ? obj.photoId.trim() : undefined,
    archived: Boolean(obj.archived),
    createdAt: typeof obj.createdAt === 'string' && obj.createdAt.trim() ? obj.createdAt.trim() : new Date().toISOString(),
  };
}

function sanitizeOutfit(raw: unknown, validItemIds: Set<string>): SavedOutfit | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const itemIds = Array.isArray(obj.itemIds)
    ? [...new Set(obj.itemIds.filter((id): id is string => typeof id === 'string' && validItemIds.has(id)))]
    : [];
  if (itemIds.length === 0) return null;
  const occasion: OccasionValue =
    typeof obj.occasion === 'string' && OCCASION_SET.has(obj.occasion) ? (obj.occasion as OccasionValue) : 'casual';
  const season: SeasonValue =
    typeof obj.season === 'string' && SEASON_SET.has(obj.season) ? (obj.season as SeasonValue) : 'all-season';
  const source: OutfitSource =
    obj.source === 'ai-stylist' || obj.source === 'starter' || obj.source === 'manual' ? obj.source : 'manual';

  return {
    id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : createId('outfit'),
    name: typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim() : 'Saved Look',
    occasion,
    season,
    weatherNote: typeof obj.weatherNote === 'string' && obj.weatherNote.trim() ? obj.weatherNote.trim() : undefined,
    itemIds,
    notes: typeof obj.notes === 'string' && obj.notes.trim() ? obj.notes.trim() : undefined,
    source,
    wearCount: typeof obj.wearCount === 'number' && Number.isFinite(obj.wearCount) && obj.wearCount >= 0 ? Math.floor(obj.wearCount) : 0,
    lastWornAt: typeof obj.lastWornAt === 'string' && obj.lastWornAt.trim() ? obj.lastWornAt.trim() : undefined,
    createdAt: typeof obj.createdAt === 'string' && obj.createdAt.trim() ? obj.createdAt.trim() : new Date().toISOString(),
  };
}

function sanitizeCapsule(raw: unknown, validItemIds: Set<string>): TripCapsule | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const itemIds = Array.isArray(obj.itemIds)
    ? [...new Set(obj.itemIds.filter((id): id is string => typeof id === 'string' && validItemIds.has(id)))]
    : [];
  if (itemIds.length === 0) return null;
  const packedSet = new Set(itemIds);
  const packedItemIds = Array.isArray(obj.packedItemIds)
    ? [...new Set(obj.packedItemIds.filter((id): id is string => typeof id === 'string' && packedSet.has(id)))]
    : [];
  return {
    id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : createId('capsule'),
    name: typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim() : 'Trip Capsule',
    destination: typeof obj.destination === 'string' && obj.destination.trim() ? obj.destination.trim() : 'Getaway',
    days: typeof obj.days === 'number' && Number.isFinite(obj.days) && obj.days > 0 ? Math.round(obj.days) : 3,
    climate: typeof obj.climate === 'string' && obj.climate.trim() ? obj.climate.trim() : 'Mild',
    itemIds,
    packedItemIds,
    outfitIdeas: Array.isArray(obj.outfitIdeas)
      ? obj.outfitIdeas.filter((line): line is string => typeof line === 'string' && line.trim().length > 0)
      : [],
    notes: typeof obj.notes === 'string' && obj.notes.trim() ? obj.notes.trim() : undefined,
    source: obj.source === 'ai-stylist' ? 'ai-stylist' : 'manual',
    createdAt: typeof obj.createdAt === 'string' && obj.createdAt.trim() ? obj.createdAt.trim() : new Date().toISOString(),
  };
}

function sanitizeWearLog(raw: unknown, validItemIds: Set<string>): WearLogEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(obj.date)) return null;
  const itemIds = Array.isArray(obj.itemIds)
    ? [...new Set(obj.itemIds.filter((id): id is string => typeof id === 'string' && validItemIds.has(id)))]
    : [];
  if (itemIds.length === 0) return null;
  const occasion: OccasionValue | undefined =
    typeof obj.occasion === 'string' && OCCASION_SET.has(obj.occasion) ? (obj.occasion as OccasionValue) : undefined;
  return {
    id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : createId('log'),
    date: obj.date,
    outfitId: typeof obj.outfitId === 'string' && obj.outfitId.trim() ? obj.outfitId.trim() : undefined,
    outfitName: typeof obj.outfitName === 'string' && obj.outfitName.trim() ? obj.outfitName.trim() : undefined,
    itemIds,
    occasion,
    note: typeof obj.note === 'string' && obj.note.trim() ? obj.note.trim() : undefined,
  };
}

export function parseWardrobeBackup(raw: unknown): WardrobeState {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Backup file must contain a JSON object.');
  }
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.items)) {
    throw new Error('Backup JSON is missing an "items" array.');
  }
  const items = obj.items.map(sanitizeItem).filter((item): item is WardrobeItem => item !== null);
  const validIds = new Set(items.map((item) => item.id));
  const outfits = Array.isArray(obj.outfits)
    ? obj.outfits.map((entry) => sanitizeOutfit(entry, validIds)).filter((entry): entry is SavedOutfit => entry !== null)
    : [];
  const capsules = Array.isArray(obj.capsules)
    ? obj.capsules.map((entry) => sanitizeCapsule(entry, validIds)).filter((entry): entry is TripCapsule => entry !== null)
    : [];
  const wearLogs = Array.isArray(obj.wearLogs)
    ? obj.wearLogs.map((entry) => sanitizeWearLog(entry, validIds)).filter((entry): entry is WearLogEntry => entry !== null)
    : [];

  return {
    version: 1,
    currency: typeof obj.currency === 'string' && obj.currency.trim().length === 3 ? obj.currency.trim().toUpperCase() : 'USD',
    items,
    outfits,
    capsules,
    wearLogs,
  };
}

export function loadWardrobeState(storage: Pick<Storage, 'getItem'> | null = typeof window !== 'undefined' ? window.localStorage : null): WardrobeState {
  if (!storage) return createStarterWardrobeState();
  try {
    const raw = storage.getItem(WARDROBE_STORAGE_KEY);
    if (!raw) return createStarterWardrobeState();
    const parsed = JSON.parse(raw);
    return parseWardrobeBackup(parsed);
  } catch {
    return createStarterWardrobeState();
  }
}

export function saveWardrobeState(
  state: WardrobeState,
  storage: Pick<Storage, 'setItem'> | null = typeof window !== 'undefined' ? window.localStorage : null,
): void {
  if (!storage) return;
  try {
    storage.setItem(WARDROBE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function serializeWardrobeBackup(state: WardrobeState): string {
  return JSON.stringify(state, null, 2);
}

// Pure state transitions

export function addItemToState(
  state: WardrobeState,
  input: Omit<WardrobeItem, 'id' | 'wearCount' | 'wearsSinceWash' | 'createdAt'> & { id?: string; wearCount?: number; wearsSinceWash?: number },
): WardrobeState {
  const next: WardrobeItem = {
    ...input,
    id: input.id ?? createId('item'),
    wearCount: input.wearCount ?? 0,
    wearsSinceWash: input.wearsSinceWash ?? 0,
    createdAt: new Date().toISOString(),
  };
  return {
    ...state,
    items: [next, ...state.items],
  };
}

export function updateItemInState(state: WardrobeState, itemId: string, patch: Partial<WardrobeItem>): WardrobeState {
  return {
    ...state,
    items: state.items.map((item) => (item.id === itemId ? { ...item, ...patch, id: item.id } : item)),
  };
}

export function deleteItemFromState(state: WardrobeState, itemId: string): WardrobeState {
  return {
    ...state,
    items: state.items.filter((item) => item.id !== itemId),
    outfits: state.outfits
      .map((outfit) => ({ ...outfit, itemIds: outfit.itemIds.filter((id) => id !== itemId) }))
      .filter((outfit) => outfit.itemIds.length > 0),
    capsules: state.capsules
      .map((cap) => ({
        ...cap,
        itemIds: cap.itemIds.filter((id) => id !== itemId),
        packedItemIds: cap.packedItemIds.filter((id) => id !== itemId),
      }))
      .filter((cap) => cap.itemIds.length > 0),
    wearLogs: state.wearLogs
      .map((log) => ({ ...log, itemIds: log.itemIds.filter((id) => id !== itemId) }))
      .filter((log) => log.itemIds.length > 0),
  };
}

export function logItemWearInState(state: WardrobeState, itemId: string, date = getTodayIsoDate()): WardrobeState {
  const target = state.items.find((item) => item.id === itemId);
  if (!target) return state;

  const nextItems = state.items.map((item) =>
    item.id === itemId
      ? {
          ...item,
          wearCount: item.wearCount + 1,
          wearsSinceWash: item.wearsSinceWash + 1,
          lastWornAt: !item.lastWornAt || date >= item.lastWornAt ? date : item.lastWornAt,
        }
      : item,
  );

  // Merge into an existing manual single-item log for that date if present, otherwise add a clean entry
  const existingIdx = state.wearLogs.findIndex((log) => log.date === date && !log.outfitId);
  let nextLogs: WearLogEntry[];
  if (existingIdx >= 0) {
    nextLogs = state.wearLogs.map((log, idx) =>
      idx === existingIdx
        ? { ...log, itemIds: [...new Set([...log.itemIds, itemId])] }
        : log,
    );
  } else {
    nextLogs = [
      {
        id: createId('log'),
        date,
        itemIds: [itemId],
      },
      ...state.wearLogs,
    ];
  }

  return {
    ...state,
    items: nextItems,
    wearLogs: nextLogs,
  };
}

export function markItemWashedInState(state: WardrobeState, itemId: string): WardrobeState {
  return {
    ...state,
    items: state.items.map((item) => (item.id === itemId ? { ...item, wearsSinceWash: 0 } : item)),
  };
}

export function toggleFavoriteInState(state: WardrobeState, itemId: string): WardrobeState {
  return {
    ...state,
    items: state.items.map((item) => (item.id === itemId ? { ...item, favorite: !item.favorite } : item)),
  };
}

export function saveOutfitToState(
  state: WardrobeState,
  input: Omit<SavedOutfit, 'id' | 'wearCount' | 'createdAt'> & { id?: string },
): { state: WardrobeState; outfit: SavedOutfit } {
  const validSet = new Set(state.items.map((item) => item.id));
  const cleanIds = [...new Set(input.itemIds.filter((id) => validSet.has(id)))];
  const outfit: SavedOutfit = {
    ...input,
    id: input.id ?? createId('outfit'),
    itemIds: cleanIds,
    wearCount: 0,
    createdAt: new Date().toISOString(),
  };
  return {
    outfit,
    state: {
      ...state,
      outfits: [outfit, ...state.outfits],
    },
  };
}

export function deleteOutfitFromState(state: WardrobeState, outfitId: string): WardrobeState {
  return {
    ...state,
    outfits: state.outfits.filter((outfit) => outfit.id !== outfitId),
  };
}

export function wearOutfitInState(
  state: WardrobeState,
  outfitId: string,
  date = getTodayIsoDate(),
  note?: string,
): WardrobeState {
  const outfit = state.outfits.find((entry) => entry.id === outfitId);
  if (!outfit) return state;
  const wornIds = new Set(outfit.itemIds);

  const nextItems = state.items.map((item) =>
    wornIds.has(item.id)
      ? {
          ...item,
          wearCount: item.wearCount + 1,
          wearsSinceWash: item.wearsSinceWash + 1,
          lastWornAt: !item.lastWornAt || date >= item.lastWornAt ? date : item.lastWornAt,
        }
      : item,
  );

  const nextOutfits = state.outfits.map((entry) =>
    entry.id === outfitId
      ? {
          ...entry,
          wearCount: entry.wearCount + 1,
          lastWornAt: !entry.lastWornAt || date >= entry.lastWornAt ? date : entry.lastWornAt,
        }
      : entry,
  );

  const logEntry: WearLogEntry = {
    id: createId('log'),
    date,
    outfitId: outfit.id,
    outfitName: outfit.name,
    itemIds: [...outfit.itemIds],
    occasion: outfit.occasion,
    note: note?.trim() || undefined,
  };

  return {
    ...state,
    items: nextItems,
    outfits: nextOutfits,
    wearLogs: [logEntry, ...state.wearLogs],
  };
}

export function addManualWearLogInState(
  state: WardrobeState,
  entry: Omit<WearLogEntry, 'id'>,
): WardrobeState {
  const validIds = new Set(state.items.map((item) => item.id));
  const cleanIds = [...new Set(entry.itemIds.filter((id) => validIds.has(id)))];
  if (cleanIds.length === 0) return state;
  const wornSet = new Set(cleanIds);

  const nextItems = state.items.map((item) =>
    wornSet.has(item.id)
      ? {
          ...item,
          wearCount: item.wearCount + 1,
          wearsSinceWash: item.wearsSinceWash + 1,
          lastWornAt: !item.lastWornAt || entry.date >= item.lastWornAt ? entry.date : item.lastWornAt,
        }
      : item,
  );

  const nextLog: WearLogEntry = {
    ...entry,
    id: createId('log'),
    itemIds: cleanIds,
  };

  return {
    ...state,
    items: nextItems,
    wearLogs: [nextLog, ...state.wearLogs],
  };
}

export function deleteWearLogFromState(state: WardrobeState, logId: string): WardrobeState {
  return {
    ...state,
    wearLogs: state.wearLogs.filter((entry) => entry.id !== logId),
  };
}

export function saveCapsuleToState(
  state: WardrobeState,
  input: Omit<TripCapsule, 'id' | 'packedItemIds' | 'createdAt'> & { id?: string; packedItemIds?: string[] },
): { state: WardrobeState; capsule: TripCapsule } {
  const validSet = new Set(state.items.map((item) => item.id));
  const cleanIds = [...new Set(input.itemIds.filter((id) => validSet.has(id)))];
  const capsule: TripCapsule = {
    ...input,
    id: input.id ?? createId('capsule'),
    itemIds: cleanIds,
    packedItemIds: (input.packedItemIds ?? []).filter((id) => cleanIds.includes(id)),
    createdAt: new Date().toISOString(),
  };
  return {
    capsule,
    state: {
      ...state,
      capsules: [capsule, ...state.capsules],
    },
  };
}

export function toggleCapsulePackedInState(state: WardrobeState, capsuleId: string, itemId: string): WardrobeState {
  return {
    ...state,
    capsules: state.capsules.map((cap) => {
      if (cap.id !== capsuleId) return cap;
      const exists = cap.packedItemIds.includes(itemId);
      return {
        ...cap,
        packedItemIds: exists
          ? cap.packedItemIds.filter((id) => id !== itemId)
          : [...cap.packedItemIds, itemId],
      };
    }),
  };
}

export function deleteCapsuleFromState(state: WardrobeState, capsuleId: string): WardrobeState {
  return {
    ...state,
    capsules: state.capsules.filter((cap) => cap.id !== capsuleId),
  };
}
