import {
  isNimiConnectionRequiredResult,
  requireNimiRuntime,
  type NimiAppScope,
} from '@nimiplatform/app-shell';
import {
  calculateEffectiveCpw,
  calculateExactCpw,
  itemNeedsWash,
} from '@/domain/analytics';
import type { WardrobeItem } from '@/domain/types';
import {
  OCCASION_VALUES,
  SEASON_VALUES,
  type OccasionValue,
  type SeasonValue,
} from '@/domain/vocabulary';

export const STYLIST_SLOT_ID = 'stylist' as const;

export type StylistMode = 'outfit' | 'capsule' | 'cpw-audit';

export interface ParsedOutfitProposal {
  kind: 'outfit';
  name: string;
  occasion: OccasionValue;
  season: SeasonValue;
  weatherNote?: string;
  itemIds: string[];
  notes: string;
}

export interface ParsedCapsuleProposal {
  kind: 'capsule';
  name: string;
  destination: string;
  days: number;
  climate: string;
  itemIds: string[];
  outfitIdeas: string[];
  notes: string;
}

export type ParsedStylistProposal = ParsedOutfitProposal | ParsedCapsuleProposal;

export interface ParsedStylistResult {
  prose: string;
  proposal: ParsedStylistProposal | null;
}

export interface RunStylistRequest {
  mode: StylistMode;
  prompt: string;
  items: readonly WardrobeItem[];
  preferUnderutilized?: boolean;
  excludeNeedsWash?: boolean;
  signal?: AbortSignal;
  onDelta?: (chunk: string, fullText: string) => void;
  onActiveScope?: (scope: NimiAppScope) => void;
}

export type RunStylistOutcome =
  | { readonly kind: 'connection-required' }
  | { readonly kind: 'aborted'; readonly text: string }
  | { readonly kind: 'completed'; readonly text: string; readonly parsed: ParsedStylistResult }
  | { readonly kind: 'error'; readonly message: string; readonly text: string };

const OCCASION_SET = new Set<string>(OCCASION_VALUES);
const SEASON_SET = new Set<string>(SEASON_VALUES);

export function formatWardrobeContextForPrompt(
  items: readonly WardrobeItem[],
  options: { excludeNeedsWash?: boolean; mode?: StylistMode } = {},
): string {
  const active = items.filter((item) => !item.archived);
  const eligible = options.excludeNeedsWash
    ? active.filter((item) => !itemNeedsWash(item))
    : active;
  const list = eligible.length > 0 ? eligible : active;

  return list
    .map((item) => {
      const cpw = calculateExactCpw(item);
      const effCpw = calculateEffectiveCpw(item);
      const priceStr =
        typeof item.purchasePrice === 'number' && item.purchasePrice > 0
          ? `$${item.purchasePrice}`
          : 'unpriced';
      const cpwStr =
        cpw !== null
          ? `$${cpw.toFixed(2)}/wear`
          : effCpw !== null
            ? `unworn ($${effCpw.toFixed(0)} unamortized)`
            : 'n/a';
      const washFlag = itemNeedsWash(item) ? ' [NEEDS WASH]' : '';
      return `- id="${item.id}" | ${item.name} | type=${item.type}${item.subtype ? `/${item.subtype}` : ''} | color=${item.primaryColor} | material=${item.material} | formality=${item.formality} | seasons=${item.seasons.join(',')} | wears=${item.wearCount} | price=${priceStr} | cpw=${cpwStr}${washFlag}`;
    })
    .join('\n');
}

export function buildStylistMessages(
  request: Pick<RunStylistRequest, 'mode' | 'prompt' | 'items' | 'preferUnderutilized' | 'excludeNeedsWash'>,
): ReadonlyArray<{ readonly role: 'system' | 'user'; readonly text: string }> {
  const inventory = formatWardrobeContextForPrompt(request.items, {
    excludeNeedsWash: request.excludeNeedsWash,
    mode: request.mode,
  });

  if (request.mode === 'capsule') {
    return [
      {
        role: 'system',
        text: [
          'You are Wardrowbe AI Stylist, a crisp editorial capsule wardrobe planner.',
          'ONLY select garments from the user wardrobe list below using their exact `id` strings. Never invent items or IDs.',
          'Write a concise, practical packing rationale and 3–5 concrete mix-and-match outfit ideas, then end your reply with ONE fenced ```json block matching this exact schema:',
          '```json',
          '{',
          '  "name": "Short capsule title",',
          '  "destination": "City or trip type",',
          '  "days": 4,',
          '  "climate": "Temperature & weather summary",',
          '  "itemIds": ["item-id-1", "item-id-2"],',
          '  "outfitIdeas": ["Day 1: ...", "Evening: ..."],',
          '  "notes": "One-sentence packing note"',
          '}',
          '```',
        ].join('\n'),
      },
      {
        role: 'user',
        text: [
          `Trip brief: ${request.prompt.trim() || '4-day mild city trip, mix of casual walking and one smart dinner, carry-on only.'}`,
          request.preferUnderutilized ? 'Preference: include at least one underutilized / high-CPW piece if practical.' : '',
          '',
          'Available wardrobe items:',
          inventory,
        ]
          .filter(Boolean)
          .join('\n'),
      },
    ];
  }

  if (request.mode === 'cpw-audit') {
    return [
      {
        role: 'system',
        text: [
          'You are Wardrowbe AI Stylist, an editorial wardrobe cost-per-wear (CPW) coach.',
          'Analyze the user wardrobe below, call out the highest cost-per-wear / least worn pieces, explain why they might be sitting idle, and assemble ONE wearable rescue outfit combining at least one high-CPW piece with proven everyday staples.',
          'ONLY reference exact `id` strings from the inventory. End your reply with ONE fenced ```json block matching this exact schema:',
          '```json',
          '{',
          '  "name": "Rescue outfit title",',
          '  "occasion": "smart-casual",',
          '  "season": "fall",',
          '  "weatherNote": "Optional weather note",',
          '  "itemIds": ["item-id-1", "item-id-2"],',
          '  "notes": "Why this pairing unlocks the underutilized item"',
          '}',
          '```',
        ].join('\n'),
      },
      {
        role: 'user',
        text: [
          `Audit focus: ${request.prompt.trim() || 'Find my highest cost-per-wear pieces and show me an approachable outfit to wear this week.'}`,
          '',
          'Wardrobe inventory with wear counts and CPW:',
          inventory,
        ].join('\n'),
      },
    ];
  }

  return [
    {
      role: 'system',
      text: [
        'You are Wardrowbe AI Stylist, a refined editorial personal stylist.',
        'Build ONE cohesive, weather-appropriate outfit strictly from the user wardrobe below using exact `id` values. Never invent items or IDs.',
        'Explain why the proportions, palette, fabrics, and layering work in 3–5 concise sentences, then end your reply with ONE fenced ```json block matching this exact schema:',
        '```json',
        '{',
        '  "name": "Editorial outfit title",',
        '  "occasion": "smart-casual",',
        '  "season": "fall",',
        '  "weatherNote": "14°C · Rainy",',
        '  "itemIds": ["item-id-1", "item-id-2", "item-id-3"],',
        '  "notes": "One-sentence styling summary"',
        '}',
        '```',
      ].join('\n'),
    },
    {
      role: 'user',
      text: [
        `Styling brief: ${request.prompt.trim() || 'Rainy 14°C client coffee meeting'}`,
        request.preferUnderutilized ? 'Preference: favor underutilized / high-CPW garments when suitable.' : '',
        request.excludeNeedsWash ? 'Constraint: exclude garments flagged as [NEEDS WASH].' : '',
        '',
        'Available wardrobe items:',
        inventory,
      ]
        .filter(Boolean)
        .join('\n'),
    },
  ];
}

function extractJsonBlock(rawText: string): { jsonText: string; prose: string } | null {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/iu.exec(rawText);
  if (fenced && fenced[1]) {
    const prose = rawText.replace(fenced[0], '').trim();
    return { jsonText: fenced[1].trim(), prose };
  }
  const firstBrace = rawText.indexOf('{');
  const lastBrace = rawText.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    const candidate = rawText.slice(firstBrace, lastBrace + 1).trim();
    const prose = (rawText.slice(0, firstBrace) + rawText.slice(lastBrace + 1)).trim();
    return { jsonText: candidate, prose };
  }
  return null;
}

function extractFallbackItemIds(rawText: string, items: readonly WardrobeItem[]): string[] {
  const lower = rawText.toLowerCase();
  const matched: string[] = [];
  for (const item of items) {
    if (rawText.includes(item.id) || lower.includes(item.name.toLowerCase())) {
      matched.push(item.id);
    }
  }
  return [...new Set(matched)];
}

function coerceOccasion(value: unknown): OccasionValue {
  if (typeof value === 'string') {
    const slug = value.trim().toLowerCase().replace(/\s+/g, '-');
    if (OCCASION_SET.has(slug)) return slug as OccasionValue;
  }
  return 'smart-casual';
}

function coerceSeason(value: unknown): SeasonValue {
  if (typeof value === 'string') {
    const slug = value.trim().toLowerCase().replace(/\s+/g, '-');
    if (SEASON_SET.has(slug)) return slug as SeasonValue;
  }
  return 'all-season';
}

export function parseStylistResponse(
  rawText: string,
  items: readonly WardrobeItem[],
  mode: StylistMode,
): ParsedStylistResult {
  const validById = new Map(items.map((item) => [item.id, item]));
  const extracted = extractJsonBlock(rawText);
  let prose = extracted ? extracted.prose : rawText.trim();

  if (extracted) {
    try {
      const parsed = JSON.parse(extracted.jsonText) as Record<string, unknown>;
      const rawIds = Array.isArray(parsed.itemIds)
        ? parsed.itemIds
        : Array.isArray(parsed.item_ids)
          ? parsed.item_ids
          : [];
      const itemIds = [...new Set(
        rawIds
          .filter((id): id is string => typeof id === 'string')
          .map((id) => id.trim())
          .filter((id) => validById.has(id)),
      )];

      if (itemIds.length > 0) {
        if (!prose && typeof parsed.notes === 'string') {
          prose = parsed.notes.trim();
        }
        if (mode === 'capsule') {
          const outfitIdeas = Array.isArray(parsed.outfitIdeas)
            ? parsed.outfitIdeas.filter((line): line is string => typeof line === 'string' && line.trim().length > 0)
            : [];
          return {
            prose,
            proposal: {
              kind: 'capsule',
              name: typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name.trim() : 'AI Trip Capsule',
              destination: typeof parsed.destination === 'string' && parsed.destination.trim() ? parsed.destination.trim() : 'Trip',
              days: typeof parsed.days === 'number' && Number.isFinite(parsed.days) && parsed.days > 0 ? Math.round(parsed.days) : 4,
              climate: typeof parsed.climate === 'string' && parsed.climate.trim() ? parsed.climate.trim() : 'Variable',
              itemIds,
              outfitIdeas,
              notes: typeof parsed.notes === 'string' && parsed.notes.trim() ? parsed.notes.trim() : prose.slice(0, 240),
            },
          };
        }

        return {
          prose,
          proposal: {
            kind: 'outfit',
            name: typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name.trim() : 'Styled Look',
            occasion: coerceOccasion(parsed.occasion),
            season: coerceSeason(parsed.season),
            weatherNote: typeof parsed.weatherNote === 'string' && parsed.weatherNote.trim() ? parsed.weatherNote.trim() : undefined,
            itemIds,
            notes: typeof parsed.notes === 'string' && parsed.notes.trim() ? parsed.notes.trim() : prose.slice(0, 240),
          },
        };
      }
    } catch {
      // Fall through to prose-based ID/name extraction
    }
  }

  const fallbackIds = extractFallbackItemIds(rawText, items);
  if (fallbackIds.length >= 2) {
    if (mode === 'capsule') {
      return {
        prose: prose || rawText.trim(),
        proposal: {
          kind: 'capsule',
          name: 'Curated Travel Capsule',
          destination: 'Trip',
          days: 4,
          climate: 'Mixed',
          itemIds: fallbackIds,
          outfitIdeas: [],
          notes: (prose || rawText).trim().slice(0, 240),
        },
      };
    }
    return {
      prose: prose || rawText.trim(),
      proposal: {
        kind: 'outfit',
        name: mode === 'cpw-audit' ? 'CPW Rescue Outfit' : 'AI Styled Outfit',
        occasion: 'smart-casual',
        season: 'all-season',
        itemIds: fallbackIds,
        notes: (prose || rawText).trim().slice(0, 240),
      },
    };
  }

  return {
    prose: prose || rawText.trim(),
    proposal: null,
  };
}

function featureLabelForMode(mode: StylistMode): string {
  switch (mode) {
    case 'capsule':
      return 'Trip Capsule Packing List';
    case 'cpw-audit':
      return 'Cost-Per-Wear Wardrobe Audit';
    default:
      return 'Daily Outfit Stylist';
  }
}

export async function runWardrobeStylist(request: RunStylistRequest): Promise<RunStylistOutcome> {
  if (request.signal?.aborted) {
    return { kind: 'aborted', text: '' };
  }

  let gate;
  try {
    gate = await requireNimiRuntime({
      feature: featureLabelForMode(request.mode),
      action: 'ai',
      slotId: STYLIST_SLOT_ID,
      signal: request.signal,
    });
  } catch (error) {
    if (request.signal?.aborted) {
      return { kind: 'aborted', text: '' };
    }
    return {
      kind: 'error',
      message: error instanceof Error ? error.message : String(error),
      text: '',
    };
  }

  if (!gate.ok) {
    if (isNimiConnectionRequiredResult(gate)) {
      return { kind: 'connection-required' };
    }
    return { kind: 'connection-required' };
  }

  const { scope } = gate;
  request.onActiveScope?.(scope);

  if (request.signal?.aborted || scope.signal.aborted) {
    return { kind: 'aborted', text: '' };
  }

  const messages = buildStylistMessages(request);
  let fullText = '';
  let stream: Awaited<ReturnType<typeof scope.client.ai.text.streamTurn>> | null = null;
  let cancelled = false;

  const cancelStream = () => {
    cancelled = true;
    if (stream && typeof stream.cancel === 'function') {
      void stream.cancel().catch(() => undefined);
    }
  };

  request.signal?.addEventListener('abort', cancelStream, { once: true });
  scope.signal.addEventListener('abort', cancelStream, { once: true });

  try {
    stream = await scope.client.ai.text.streamTurn({
      selection: { slotId: STYLIST_SLOT_ID },
      messages,
      temperature: 0.5,
    });

    if (cancelled || request.signal?.aborted || scope.signal.aborted) {
      cancelStream();
      return { kind: 'aborted', text: fullText };
    }

    for await (const event of stream) {
      if (cancelled || request.signal?.aborted || scope.signal.aborted) {
        cancelStream();
        return { kind: 'aborted', text: fullText };
      }
      if (event.type === 'delta' && typeof event.text === 'string') {
        fullText += event.text;
        request.onDelta?.(event.text, fullText);
      } else if (event.type === 'failed') {
        const message = event.actionHint || event.reasonCode || 'The stylist model failed to complete this turn.';
        return { kind: 'error', message, text: fullText };
      }
    }

    if (cancelled || request.signal?.aborted || scope.signal.aborted) {
      return { kind: 'aborted', text: fullText };
    }

    return {
      kind: 'completed',
      text: fullText,
      parsed: parseStylistResponse(fullText, request.items, request.mode),
    };
  } catch (error) {
    if (cancelled || request.signal?.aborted || scope.signal.aborted) {
      return { kind: 'aborted', text: fullText };
    }
    return {
      kind: 'error',
      message: error instanceof Error ? error.message : String(error),
      text: fullText,
    };
  } finally {
    request.signal?.removeEventListener('abort', cancelStream);
    scope.signal.removeEventListener('abort', cancelStream);
  }
}
