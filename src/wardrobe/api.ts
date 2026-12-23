import type {
  WardrobeAnalytics,
  WardrobeItem,
  WardrobeLiveSnapshot,
  WardrobeOutfit,
  WardrobeUserProfile,
  WardrobeWeather,
} from './types';

export const WARDROWBE_USER_CONFIRMED_HEADER = 'x-wardrowbe-user-confirmed';

export class WardrowbeApiError extends Error {
  readonly statusCode: number;
  readonly endpoint: string;

  constructor(message: string, statusCode: number, endpoint: string) {
    super(message);
    this.name = 'WardrowbeApiError';
    this.statusCode = statusCode;
    this.endpoint = endpoint;
  }
}

export interface WardrowbeApiClientOptions {
  readonly proxyBaseUrl: string;
  readonly fetchImpl?: typeof fetch;
}

function asObj(val: unknown): Record<string, unknown> {
  return val && typeof val === 'object' && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : {};
}

function str(val: unknown, fallback = ''): string {
  return typeof val === 'string' ? val : fallback;
}

function nullableStr(val: unknown): string | null {
  return typeof val === 'string' && val.trim() ? val : null;
}

function num(val: unknown, fallback = 0): number {
  return typeof val === 'number' && Number.isFinite(val) ? val : fallback;
}

function strList(val: unknown): string[] {
  return Array.isArray(val) ? val.filter((x): x is string => typeof x === 'string') : [];
}

function normalizeItem(raw: Record<string, unknown>): WardrobeItem {
  return {
    id: str(raw.id),
    name: str(raw.name) || `${str(raw.primary_color)} ${str(raw.type, 'Garment')}`.trim(),
    type: str(raw.type, 'unknown'),
    subtype: nullableStr(raw.subtype),
    brand: nullableStr(raw.brand),
    primaryColor: nullableStr(raw.primary_color),
    colors: strList(raw.colors),
    season: strList(raw.season),
    style: strList(raw.style),
    formality: nullableStr(raw.formality),
    status: str(raw.status, 'ready'),
    favorite: Boolean(raw.favorite),
    wearCount: num(raw.wear_count, 0),
    lastWornAt: nullableStr(raw.last_worn_at),
    needsWash: Boolean(raw.needs_wash),
    wearsSinceWash: num(raw.wears_since_wash, 0),
    isArchived: Boolean(raw.is_archived),
    thumbnailUrl: nullableStr(raw.thumbnail_url),
    imageUrl: nullableStr(raw.image_url),
  };
}

function normalizeOutfit(raw: Record<string, unknown>): WardrobeOutfit {
  const rawItems = Array.isArray(raw.items) ? raw.items : [];
  return {
    id: str(raw.id),
    name: nullableStr(raw.name),
    occasion: str(raw.occasion, 'casual'),
    status: str(raw.status, 'pending'),
    source: str(raw.source, 'manual'),
    scheduledFor: nullableStr(raw.scheduled_for),
    clonedFromOutfitId: nullableStr(raw.cloned_from_outfit_id),
    season: nullableStr(raw.season),
    formality: nullableStr(raw.formality),
    notes: nullableStr(raw.notes),
    wearCount: num(raw.wear_count, 0),
    lastWornAt: nullableStr(raw.last_worn_at),
    items: rawItems
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      .map((item) => ({
        id: str(item.id),
        type: str(item.type, 'item'),
        name: nullableStr(item.name),
        primaryColor: nullableStr(item.primary_color),
        position: num(item.position, 0),
      })),
    createdAt: str(raw.created_at),
  };
}

function normalizeAnalytics(raw: Record<string, unknown>): WardrobeAnalytics {
  const w = asObj(raw.wardrobe);
  const colors = Array.isArray(raw.color_distribution) ? raw.color_distribution : [];
  const types = Array.isArray(raw.type_distribution) ? raw.type_distribution : [];
  return {
    totalItems: num(w.total_items, 0),
    totalOutfits: num(w.total_outfits, 0),
    totalWears: num(w.total_wears, 0),
    outfitsThisWeek: num(w.outfits_this_week, 0),
    acceptanceRate: typeof w.acceptance_rate === 'number' ? w.acceptance_rate : null,
    colorDistribution: colors
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      .map((c) => ({
        color: str(c.color),
        count: num(c.count),
        percentage: num(c.percentage),
      })),
    typeDistribution: types
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      .map((t) => ({
        type: str(t.type),
        count: num(t.count),
        percentage: num(t.percentage),
      })),
    insights: strList(raw.insights),
  };
}

function normalizeWeather(raw: Record<string, unknown>): WardrobeWeather {
  return {
    temperature: num(raw.temperature, 20),
    feelsLike: num(raw.feels_like, num(raw.temperature, 20)),
    condition: str(raw.condition, 'clear'),
    precipitationChance: num(raw.precipitation_chance, 0),
    humidity: num(raw.humidity, 50),
  };
}

export class WardrowbeApiClient {
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;

  constructor(options: WardrowbeApiClientOptions) {
    this.baseUrl = options.proxyBaseUrl.replace(/\/+$/u, '');
    this.fetchImpl = options.fetchImpl ?? globalThis.fetch;
  }

  private async requestJson<T>(
    endpoint: string,
    init: {
      method?: 'GET' | 'POST' | 'PATCH';
      body?: Record<string, unknown>;
      userConfirmed?: boolean;
      signal?: AbortSignal;
    } = {},
  ): Promise<T> {
    const method = init.method ?? 'GET';
    const headers: Record<string, string> = { accept: 'application/json' };
    if (init.body !== undefined) headers['content-type'] = 'application/json';
    if (init.userConfirmed) headers[WARDROWBE_USER_CONFIRMED_HEADER] = 'true';

    const res = await this.fetchImpl(`${this.baseUrl}${endpoint}`, {
      method,
      headers,
      ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
      signal: init.signal,
    });

    const payload = await res.json().catch(() => null);
    if (!res.ok) {
      const errObj = asObj(payload);
      const msg =
        (typeof errObj.error === 'string' && errObj.error) ||
        (typeof errObj.detail === 'string' && errObj.detail) ||
        `Wardrowbe API ${method} ${endpoint} failed (HTTP ${res.status}).`;
      throw new WardrowbeApiError(msg, res.status, endpoint);
    }
    return payload as T;
  }

  async getSession(signal?: AbortSignal): Promise<WardrobeUserProfile> {
    const raw = await this.requestJson<Record<string, unknown>>('/api/v1/auth/session', { signal });
    return {
      id: str(raw.id),
      email: str(raw.email),
      displayName: str(raw.display_name) || str(raw.email, 'Wardrowbe User'),
    };
  }

  async listItems(signal?: AbortSignal): Promise<WardrobeItem[]> {
    const raw = await this.requestJson<Record<string, unknown>>('/api/v1/items?page=1&page_size=100', {
      signal,
    });
    const list = Array.isArray(raw.items) ? raw.items : [];
    return list
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      .map(normalizeItem);
  }

  async listOutfits(signal?: AbortSignal): Promise<WardrobeOutfit[]> {
    const raw = await this.requestJson<Record<string, unknown>>(
      '/api/v1/outfits?page=1&page_size=50',
      { signal },
    );
    const list = Array.isArray(raw.outfits) ? raw.outfits : [];
    return list
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      .map(normalizeOutfit);
  }

  async getAnalytics(signal?: AbortSignal): Promise<WardrobeAnalytics> {
    const raw = await this.requestJson<Record<string, unknown>>('/api/v1/analytics', { signal });
    return normalizeAnalytics(raw);
  }

  async getWeather(signal?: AbortSignal): Promise<WardrobeWeather | null> {
    try {
      const raw = await this.requestJson<Record<string, unknown>>('/api/v1/weather/current', {
        signal,
      });
      return normalizeWeather(raw);
    } catch {
      return null;
    }
  }

  async fetchSnapshot(signal?: AbortSignal): Promise<WardrobeLiveSnapshot> {
    const [user, items, outfits, analytics, weather] = await Promise.all([
      this.getSession(signal),
      this.listItems(signal),
      this.listOutfits(signal),
      this.getAnalytics(signal).catch(() => null),
      this.getWeather(signal),
    ]);
    const itemTypes = [...new Set(items.map((i) => i.type).filter(Boolean))].sort();
    return {
      fetchedAt: new Date().toISOString(),
      user,
      items,
      outfits,
      analytics,
      weather,
      itemTypes,
    };
  }

  async logItemWear(
    itemId: string,
    input: { wornAt?: string; occasion?: string; notes?: string },
    userConfirmed: boolean,
    signal?: AbortSignal,
  ): Promise<WardrobeItem> {
    const body: Record<string, unknown> = {
      ...(input.wornAt ? { worn_at: input.wornAt } : {}),
      ...(input.occasion ? { occasion: input.occasion } : {}),
      ...(input.notes?.trim() ? { notes: input.notes.trim() } : {}),
    };
    const raw = await this.requestJson<Record<string, unknown>>(
      `/api/v1/items/${encodeURIComponent(itemId)}/wear`,
      { method: 'POST', body, userConfirmed, signal },
    );
    return normalizeItem(raw);
  }

  async logItemWash(
    itemId: string,
    userConfirmed: boolean,
    signal?: AbortSignal,
  ): Promise<WardrobeItem> {
    const raw = await this.requestJson<Record<string, unknown>>(
      `/api/v1/items/${encodeURIComponent(itemId)}/wash`,
      { method: 'POST', body: {}, userConfirmed, signal },
    );
    return normalizeItem(raw);
  }

  async toggleItemFavorite(
    itemId: string,
    favorite: boolean,
    userConfirmed: boolean,
    signal?: AbortSignal,
  ): Promise<WardrobeItem> {
    const raw = await this.requestJson<Record<string, unknown>>(
      `/api/v1/items/${encodeURIComponent(itemId)}`,
      { method: 'PATCH', body: { favorite }, userConfirmed, signal },
    );
    return normalizeItem(raw);
  }

  /**
   * Matches upstream `StudioCreateRequest` (strict `extra="forbid"`):
   * `items`, `occasion`, optional `name`, `scheduled_for`, `mark_worn`, `season`, `formality`, `notes`.
   */
  async createStudioOutfit(
    input: {
      items: readonly string[];
      occasion: string;
      name?: string;
      markWorn?: boolean;
      notes?: string;
    },
    userConfirmed: boolean,
    signal?: AbortSignal,
  ): Promise<WardrobeOutfit> {
    const body: Record<string, unknown> = {
      items: [...input.items],
      occasion: input.occasion.trim().toLowerCase(),
      ...(input.name?.trim() ? { name: input.name.trim() } : {}),
      ...(input.markWorn !== undefined ? { mark_worn: input.markWorn } : {}),
      ...(input.notes?.trim() ? { notes: input.notes.trim() } : {}),
    };
    const raw = await this.requestJson<Record<string, unknown>>('/api/v1/outfits/studio', {
      method: 'POST',
      body,
      userConfirmed,
      signal,
    });
    return normalizeOutfit(raw);
  }

  async wearOutfitToday(
    outfitId: string,
    userConfirmed: boolean,
    signal?: AbortSignal,
  ): Promise<WardrobeOutfit> {
    const raw = await this.requestJson<Record<string, unknown>>(
      `/api/v1/outfits/${encodeURIComponent(outfitId)}/wear-today`,
      { method: 'POST', body: {}, userConfirmed, signal },
    );
    return normalizeOutfit(raw);
  }
}
