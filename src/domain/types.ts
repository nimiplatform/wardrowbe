import type {
  ClothingColorValue,
  ClothingTypeValue,
  FitValue,
  FormalityValue,
  ItemStyleValue,
  MaterialValue,
  OccasionValue,
  PatternValue,
  SeasonValue,
} from './vocabulary';

export interface WardrobeItem {
  id: string;
  name: string;
  type: ClothingTypeValue;
  subtype?: string;
  brand?: string;
  primaryColor: ClothingColorValue;
  colors: ClothingColorValue[];
  material: MaterialValue;
  pattern: PatternValue;
  formality: FormalityValue;
  fit: FitValue;
  seasons: SeasonValue[];
  styles: ItemStyleValue[];
  purchasePrice?: number;
  purchaseDate?: string;
  wearCount: number;
  lastWornAt?: string;
  wearsSinceWash: number;
  washInterval?: number;
  favorite: boolean;
  notes?: string;
  photoId?: string;
  archived?: boolean;
  createdAt: string;
}

export type OutfitSource = 'manual' | 'ai-stylist' | 'starter';

export interface SavedOutfit {
  id: string;
  name: string;
  occasion: OccasionValue;
  season: SeasonValue;
  weatherNote?: string;
  itemIds: string[];
  notes?: string;
  source: OutfitSource;
  wearCount: number;
  lastWornAt?: string;
  createdAt: string;
}

export interface TripCapsule {
  id: string;
  name: string;
  destination: string;
  days: number;
  climate: string;
  itemIds: string[];
  packedItemIds: string[];
  outfitIdeas: string[];
  notes?: string;
  source: 'manual' | 'ai-stylist';
  createdAt: string;
}

export interface WearLogEntry {
  id: string;
  date: string; // YYYY-MM-DD
  outfitId?: string;
  outfitName?: string;
  itemIds: string[];
  occasion?: OccasionValue;
  note?: string;
}

export interface WardrobeState {
  version: 1;
  currency: string;
  items: WardrobeItem[];
  outfits: SavedOutfit[];
  capsules: TripCapsule[];
  wearLogs: WearLogEntry[];
}
