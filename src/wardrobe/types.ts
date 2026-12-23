export interface WardrobeUserProfile {
  readonly id: string;
  readonly email: string;
  readonly displayName: string;
}

export interface WardrobeItem {
  readonly id: string;
  readonly name: string;
  readonly type: string;
  readonly subtype: string | null;
  readonly brand: string | null;
  readonly primaryColor: string | null;
  readonly colors: readonly string[];
  readonly season: readonly string[];
  readonly style: readonly string[];
  readonly formality: string | null;
  readonly status: string;
  readonly favorite: boolean;
  readonly wearCount: number;
  readonly lastWornAt: string | null;
  readonly needsWash: boolean;
  readonly wearsSinceWash: number;
  readonly isArchived: boolean;
  readonly thumbnailUrl: string | null;
  readonly imageUrl: string | null;
}

export interface WardrobeOutfitItem {
  readonly id: string;
  readonly type: string;
  readonly name: string | null;
  readonly primaryColor: string | null;
  readonly position: number;
}

export interface WardrobeOutfit {
  readonly id: string;
  readonly name: string | null;
  readonly occasion: string;
  readonly status: string;
  readonly source: string;
  readonly scheduledFor: string | null;
  readonly clonedFromOutfitId: string | null;
  readonly season: string | null;
  readonly formality: string | null;
  readonly notes: string | null;
  readonly wearCount: number;
  readonly lastWornAt: string | null;
  readonly items: readonly WardrobeOutfitItem[];
  readonly createdAt: string;
}

export interface WardrobeAnalytics {
  readonly totalItems: number;
  readonly totalOutfits: number;
  readonly totalWears: number;
  readonly outfitsThisWeek: number;
  readonly acceptanceRate: number | null;
  readonly colorDistribution: readonly { readonly color: string; readonly count: number; readonly percentage: number }[];
  readonly typeDistribution: readonly { readonly type: string; readonly count: number; readonly percentage: number }[];
  readonly insights: readonly string[];
}

export interface WardrobeWeather {
  readonly temperature: number;
  readonly feelsLike: number;
  readonly condition: string;
  readonly precipitationChance: number;
  readonly humidity: number;
}

export interface WardrobeLiveSnapshot {
  readonly fetchedAt: string;
  readonly user: WardrobeUserProfile;
  readonly items: readonly WardrobeItem[];
  readonly outfits: readonly WardrobeOutfit[];
  readonly analytics: WardrobeAnalytics | null;
  readonly weather: WardrobeWeather | null;
  readonly itemTypes: readonly string[];
}

export interface WardrowbeConnectionInfo {
  readonly serverUrl: string;
  readonly serverOrigin: string;
  readonly label: string;
  readonly hasAccessToken: true;
  readonly updatedAt: string;
  readonly sessionOnly: boolean;
  readonly proxyBaseUrl: string;
}

export interface WardrowbeReconnectHint {
  readonly serverUrl: string;
  readonly label: string;
  readonly reason: 'legacy-plaintext-purged' | 'encryption-unavailable' | 'session-only-reconnect';
}

export interface WardrowbeConnectionTestResult {
  readonly ok: boolean;
  readonly statusCode: number;
  readonly serverUrl?: string;
  readonly serverOrigin?: string;
  readonly profile?: WardrobeUserProfile;
  readonly error?: string;
}

export interface WardrowbeHostBridge {
  readonly getConnection: () => Promise<WardrowbeConnectionInfo | null>;
  readonly getReconnectHint: () => Promise<WardrowbeReconnectHint | null>;
  readonly testConnection: (input: {
    serverUrl: string;
    accessToken: string;
  }) => Promise<WardrowbeConnectionTestResult>;
  readonly saveConnection: (input: {
    serverUrl: string;
    accessToken: string;
    label?: string;
  }) => Promise<WardrowbeConnectionInfo>;
  readonly disconnect: () => Promise<{ ok: boolean }>;
}
