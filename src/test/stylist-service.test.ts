import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createStarterWardrobeState } from '@/domain/starter-data';
import {
  STYLIST_SLOT_ID,
  parseStylistResponse,
  runWardrobeStylist,
} from '@/nimi/stylist-service';

const requireNimiRuntimeMock = vi.fn();

vi.mock('@nimiplatform/app-shell', () => ({
  NIMI_CONNECTION_REQUIRED_REASON_CODE: 'NIMI_CONNECTION_REQUIRED',
  requireNimiRuntime: (...args: unknown[]) => requireNimiRuntimeMock(...args),
  isNimiConnectionRequiredResult: (value: unknown) =>
    Boolean(
      value &&
        typeof value === 'object' &&
        (value as { ok?: unknown }).ok === false &&
        (value as { reasonCode?: unknown }).reasonCode === 'NIMI_CONNECTION_REQUIRED',
    ),
}));

describe('AI Stylist service & response parsing', () => {
  const starterItems = createStarterWardrobeState().items;

  beforeEach(() => {
    requireNimiRuntimeMock.mockReset();
  });

  it('parses fenced JSON outfit responses and filters out hallucinated item IDs', () => {
    const raw = [
      'Start with your water-repellent rain trench over the charcoal merino sweater and black wool trousers.',
      '```json',
      JSON.stringify({
        name: 'Rainy Coffee Briefing',
        occasion: 'smart-casual',
        season: 'fall',
        weatherNote: '14°C · Rainy',
        itemIds: ['item-trench-tan', 'item-sweater-charcoal', 'item-trousers-black', 'hallucinated-999'],
        notes: 'Balanced monochrome base framed by warm tan gabardine.',
      }),
      '```',
    ].join('\n');

    const parsed = parseStylistResponse(raw, starterItems, 'outfit');
    expect(parsed.prose).toContain('water-repellent rain trench');
    expect(parsed.prose).not.toContain('```json');
    expect(parsed.proposal?.kind).toBe('outfit');
    if (parsed.proposal?.kind === 'outfit') {
      expect(parsed.proposal.name).toBe('Rainy Coffee Briefing');
      expect(parsed.proposal.itemIds).toEqual([
        'item-trench-tan',
        'item-sweater-charcoal',
        'item-trousers-black',
      ]);
    }
  });

  it('falls back to prose garment extraction when JSON is absent', () => {
    const raw =
      'Pair your Double-Breasted Rain Trench with the Fine Merino Crewneck Sweater and Pleated Wool-Blend Trousers.';
    const parsed = parseStylistResponse(raw, starterItems, 'outfit');
    expect(parsed.proposal?.kind).toBe('outfit');
    expect(parsed.proposal?.itemIds).toEqual([
      'item-trench-tan',
      'item-sweater-charcoal',
      'item-trousers-black',
    ]);
  });

  it('returns connection-required quietly when Nimi Runtime is disconnected or slot is unconfigured', async () => {
    requireNimiRuntimeMock.mockResolvedValue({
      ok: false,
      reason: 'disconnected',
      reasonCode: 'NIMI_CONNECTION_REQUIRED',
      prompted: true,
      slotId: STYLIST_SLOT_ID,
    });

    const outcome = await runWardrobeStylist({
      mode: 'outfit',
      prompt: 'Rainy 14°C client coffee meeting',
      items: starterItems,
    });

    expect(requireNimiRuntimeMock).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'ai',
        slotId: 'stylist',
      }),
    );
    expect(outcome).toEqual({ kind: 'connection-required' });
  });

  it('streams text deltas via slotId stylist and returns parsed proposal', async () => {
    const scopeController = new AbortController();
    const cancelMock = vi.fn().mockResolvedValue(undefined);
    const streamTurnMock = vi.fn().mockResolvedValue({
      cancel: cancelMock,
      async *[Symbol.asyncIterator]() {
        yield { type: 'delta', text: 'Layer the tan trench over merino.\n```json\n' };
        yield {
          type: 'delta',
          text: '{"name":"Rainy Coffee","occasion":"smart-casual","season":"fall","itemIds":["item-trench-tan","item-sweater-charcoal","item-boots-chelsea"],"notes":"Dry and sharp."}\n```',
        };
        yield { type: 'completed', finishReason: 'stop' };
      },
    });

    requireNimiRuntimeMock.mockResolvedValue({
      ok: true,
      scope: {
        signal: scopeController.signal,
        client: { ai: { text: { streamTurn: streamTurnMock } } },
      },
    });

    const chunks: string[] = [];
    const outcome = await runWardrobeStylist({
      mode: 'outfit',
      prompt: 'Rainy 14°C client coffee meeting',
      items: starterItems,
      onDelta: (chunk) => chunks.push(chunk),
    });

    expect(streamTurnMock).toHaveBeenCalledWith(
      expect.objectContaining({
        selection: { slotId: 'stylist' },
      }),
    );
    expect(chunks).toHaveLength(2);
    expect(outcome.kind).toBe('completed');
    if (outcome.kind === 'completed') {
      expect(outcome.parsed.proposal?.itemIds).toEqual([
        'item-trench-tan',
        'item-sweater-charcoal',
        'item-boots-chelsea',
      ]);
    }
  });

  it('cancels the active stream cleanly when scope.signal aborts during transient disconnect', async () => {
    const scopeController = new AbortController();
    const cancelMock = vi.fn().mockResolvedValue(undefined);
    const streamTurnMock = vi.fn().mockResolvedValue({
      cancel: cancelMock,
      async *[Symbol.asyncIterator]() {
        yield { type: 'delta', text: 'Starting recommendation...' };
        scopeController.abort(new DOMException('Disconnected', 'AbortError'));
        yield { type: 'delta', text: 'should-not-complete' };
      },
    });

    requireNimiRuntimeMock.mockResolvedValue({
      ok: true,
      scope: {
        signal: scopeController.signal,
        client: { ai: { text: { streamTurn: streamTurnMock } } },
      },
    });

    const outcome = await runWardrobeStylist({
      mode: 'outfit',
      prompt: 'Rainy meeting',
      items: starterItems,
    });

    expect(cancelMock).toHaveBeenCalled();
    expect(outcome.kind).toBe('aborted');
  });
});
