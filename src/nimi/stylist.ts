import type {
  NimiLocalAppTextMessage,
  NimiLocalAppTextTurnEvent,
  NimiLocalAppTextTurnInput,
} from '@nimiplatform/sdk/app';
import type { WardrobeLiveSnapshot } from '../wardrobe/types';
import {
  getAccountEpoch,
  getRequireRuntimeFn,
  isNimiConnectionRequiredResult,
  registerActiveNimiOperation,
  SLOT_STYLIST,
  WARDROWBE_AI_MAX_TOKENS,
  type RequireRuntimeFn,
} from './runtime';

export const STYLIST_SAFETY_NOTICE =
  'Advisory only — AI Outfit Planner reads your live Wardrowbe closet items and weather to suggest outfits and travel capsules, but never saves or logs wears automatically.';

export const STYLIST_QUICK_PROMPTS = [
  {
    id: 'today-outfit',
    label: 'Plan today’s outfit',
    prompt:
      'Build 2 cohesive outfit options from my clean, non-archived Wardrowbe items matched to current weather and casual/smart-casual wear.',
  },
  {
    id: 'underworn-revival',
    label: 'Style under-worn pieces',
    prompt:
      'Pick 3 garments with low wear counts from my live wardrobe and propose fresh outfit combinations using pieces I already own.',
  },
  {
    id: 'capsule-trip',
    label: '3-day travel capsule',
    prompt:
      'Select a minimal 8-piece mix-and-match travel capsule from my live Wardrowbe items covering daytime and evening occasions.',
  },
] as const;

export type StylistStreamResult =
  | { readonly status: 'completed'; readonly text: string }
  | { readonly status: 'canceled'; readonly text: string }
  | { readonly status: 'connection-required' }
  | { readonly status: 'failed'; readonly message: string; readonly text: string };

export interface StreamStylistAdviceOptions {
  readonly prompt: string;
  readonly snapshot: WardrobeLiveSnapshot | null;
  readonly serverOrigin?: string | null;
  readonly signal?: AbortSignal;
  readonly onDelta?: (chunk: string, fullText: string) => void;
  readonly requireRuntimeFn?: RequireRuntimeFn;
}

export function buildStylistMessages(
  prompt: string,
  snapshot: WardrobeLiveSnapshot | null,
  serverOrigin?: string | null,
): readonly NimiLocalAppTextMessage[] {
  const context = snapshot
    ? {
        connected: true,
        serverOrigin: serverOrigin ?? null,
        fetchedAt: snapshot.fetchedAt,
        weather: snapshot.weather,
        items: snapshot.items
          .filter((i) => !i.isArchived)
          .slice(0, 40)
          .map((i) => ({
            name: i.name,
            type: i.type,
            primaryColor: i.primaryColor,
            style: i.style,
            season: i.season,
            formality: i.formality,
            wearCount: i.wearCount,
            needsWash: i.needsWash,
            favorite: i.favorite,
          })),
        recentOutfits: snapshot.outfits.slice(0, 12).map((o) => ({
          name: o.name,
          occasion: o.occasion,
          wearCount: o.wearCount,
          items: o.items.map((it) => it.name ?? it.type),
        })),
        insights: snapshot.analytics?.insights ?? [],
      }
    : {
        connected: false,
        note: 'No live Wardrowbe server is currently connected. Do not fabricate garments.',
      };

  return [
    {
      role: 'system',
      text: [
        'You are the Wardrowbe AI Outfit Planner for a real self-hosted Wardrowbe FastAPI companion.',
        'STRICT BOUNDARY: You are strictly advisory. Never claim you saved an outfit or logged a wear.',
        'Only reference real garments listed in the live Wardrowbe JSON below (tokens and emails are excluded).',
      ].join('\n'),
    },
    {
      role: 'user',
      text: [
        `Request: ${prompt.trim() || 'Suggest an outfit from my clean Wardrowbe items.'}`,
        '',
        'Live Wardrowbe Closet Context:',
        JSON.stringify(context, null, 2),
      ].join('\n'),
    },
  ];
}

export async function streamStylistAdvice(
  options: StreamStylistAdviceOptions,
): Promise<StylistStreamResult> {
  const startEpoch = getAccountEpoch();
  const requireFn = getRequireRuntimeFn(options.requireRuntimeFn);
  const runtime = await requireFn({
    feature: 'AI Outfit Planner',
    action: 'ai',
    slotId: SLOT_STYLIST,
    ...(options.signal ? { signal: options.signal } : {}),
  });

  if (startEpoch !== getAccountEpoch()) return { status: 'canceled', text: '' };
  if (isNimiConnectionRequiredResult(runtime) || !runtime.ok) {
    return { status: 'connection-required' };
  }

  const { scope } = runtime;
  if (options.signal?.aborted || scope.signal.aborted) return { status: 'canceled', text: '' };

  const turnInput: NimiLocalAppTextTurnInput = {
    selection: { slotId: SLOT_STYLIST },
    messages: buildStylistMessages(options.prompt, options.snapshot, options.serverOrigin),
    maxTokens: WARDROWBE_AI_MAX_TOKENS,
    temperature: 0.45,
  };

  let fullText = '';
  let aborted = false;
  let cancelStreamFn: (() => Promise<void>) | null = null;

  const cancelStream = () => {
    if (aborted) return;
    aborted = true;
    void cancelStreamFn?.().catch(() => undefined);
  };

  const unregister = registerActiveNimiOperation(cancelStream);
  options.signal?.addEventListener('abort', cancelStream, { once: true });
  scope.signal.addEventListener('abort', cancelStream, { once: true });

  try {
    const stream = await scope.client.ai.text.streamTurn(turnInput);
    cancelStreamFn = () => Promise.resolve(stream.cancel());

    if (
      aborted ||
      startEpoch !== getAccountEpoch() ||
      options.signal?.aborted ||
      scope.signal.aborted
    ) {
      await Promise.resolve(stream.cancel()).catch(() => undefined);
      return { status: 'canceled', text: fullText };
    }

    for await (const event of stream as AsyncIterable<NimiLocalAppTextTurnEvent>) {
      if (
        aborted ||
        startEpoch !== getAccountEpoch() ||
        options.signal?.aborted ||
        scope.signal.aborted
      ) {
        await Promise.resolve(stream.cancel()).catch(() => undefined);
        return { status: 'canceled', text: fullText };
      }
      if (event.type === 'delta' && event.text) {
        fullText += event.text;
        options.onDelta?.(event.text, fullText);
      } else if (event.type === 'failed') {
        const hint = event.actionHint ? ` (${event.actionHint})` : '';
        return {
          status: 'failed',
          message: `${event.reasonCode || 'AI Outfit Planner failed'}${hint}`,
          text: fullText,
        };
      } else if (event.type === 'completed') {
        return startEpoch !== getAccountEpoch()
          ? { status: 'canceled', text: '' }
          : { status: 'completed', text: fullText };
      }
    }
    return aborted || startEpoch !== getAccountEpoch()
      ? { status: 'canceled', text: '' }
      : { status: 'completed', text: fullText };
  } catch (error) {
    if (
      aborted ||
      startEpoch !== getAccountEpoch() ||
      options.signal?.aborted ||
      scope.signal.aborted
    ) {
      return { status: 'canceled', text: fullText };
    }
    return {
      status: 'failed',
      message: error instanceof Error ? error.message : String(error),
      text: fullText,
    };
  } finally {
    unregister();
    options.signal?.removeEventListener('abort', cancelStream);
    scope.signal.removeEventListener('abort', cancelStream);
  }
}
