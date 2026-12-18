import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App } from '@/App';

const requireNimiRuntimeMock = vi.fn();
let mockShellEl: HTMLElement | null = null;

vi.mock('@nimiplatform/app-shell', () => ({
  NIMI_CONNECTION_REQUIRED_REASON_CODE: 'NIMI_CONNECTION_REQUIRED',
  getNimiShell: () => mockShellEl,
  requireNimiRuntime: (...args: unknown[]) => requireNimiRuntimeMock(...args),
  isNimiConnectionRequiredResult: (value: unknown) =>
    Boolean(
      value &&
        typeof value === 'object' &&
        (value as { ok?: unknown }).ok === false &&
        (value as { reasonCode?: unknown }).reasonCode === 'NIMI_CONNECTION_REQUIRED',
    ),
}));

describe('Wardrowbe Nimi non-intrusive boundaries & AI Stylist flow', () => {
  beforeEach(() => {
    requireNimiRuntimeMock.mockReset();
    document.body.innerHTML = '';
    mockShellEl = document.createElement('nimi-shell');
    mockShellEl.setAttribute('app-id', 'io.github.nimiplatform.wardrowbe');
    document.body.appendChild(mockShellEl);
  });

  it('starts passively with zero login wall, zero Nimi status chrome, and model pill only inside AI Stylist drawer', () => {
    render(<App />);

    // Cold launch never invokes requireNimiRuntime on mount
    expect(requireNimiRuntimeMock).not.toHaveBeenCalled();

    // Starter wardrobe is immediately interactive offline
    expect(screen.getByText('Closet Archive')).toBeInTheDocument();
    expect(screen.getByText('Double-Breasted Rain Trench')).toBeInTheDocument();

    // Zero intrusive Nimi status banners/badges or stray model pills in header/workspace
    expect(document.querySelectorAll('nimi-model-pill')).toHaveLength(0);
    expect(screen.queryByText(/guest mode/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/connect nimi/i)).not.toBeInTheDocument();

    // Opening AI Stylist mounts exactly one <nimi-model-pill slot-id="stylist">
    fireEvent.click(screen.getByTestId('nimi-wardrobe-ai-btn'));
    const pills = document.querySelectorAll('nimi-model-pill');
    expect(pills).toHaveLength(1);
    expect(pills[0]?.getAttribute('slot-id')).toBe('stylist');
    // Natural action copy is never rewritten to "Connect Nimi"
    expect(screen.getByTestId('nimi-wardrobe-ai-run-btn')).toHaveTextContent('Style Outfit');
  });

  it('runs AI Stylist on demand and saves generated outfit into Lookbook in one click', async () => {
    const scopeController = new AbortController();
    requireNimiRuntimeMock.mockResolvedValue({
      ok: true,
      scope: {
        signal: scopeController.signal,
        client: {
          ai: {
            text: {
              streamTurn: vi.fn().mockResolvedValue({
                cancel: vi.fn().mockResolvedValue(undefined),
                async *[Symbol.asyncIterator]() {
                  yield {
                    type: 'delta',
                    text: [
                      'Combine your water-repellent tan trench with the charcoal merino sweater, black wool trousers, and weatherproof suede Chelsea boots.',
                      '```json',
                      JSON.stringify({
                        name: 'Rainy Espresso Meeting',
                        occasion: 'smart-casual',
                        season: 'fall',
                        weatherNote: '14°C · Rainy',
                        itemIds: [
                          'item-trench-tan',
                          'item-sweater-charcoal',
                          'item-trousers-black',
                          'item-boots-chelsea',
                        ],
                        notes: 'Rain-ready trench + chocolate suede boots for polished warmth.',
                      }),
                      '```',
                    ].join('\n'),
                  };
                  yield { type: 'completed', finishReason: 'stop' };
                },
              }),
            },
          },
        },
      },
    });

    render(<App />);
    fireEvent.click(screen.getByTestId('nimi-wardrobe-ai-btn'));
    fireEvent.change(screen.getByTestId('nimi-wardrobe-ai-prompt'), {
      target: { value: 'Rainy 14°C client coffee meeting' },
    });
    fireEvent.click(screen.getByTestId('nimi-wardrobe-ai-run-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('nimi-wardrobe-apply-btn')).toBeInTheDocument();
    });

    expect(screen.getByText('Rainy Espresso Meeting')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('nimi-wardrobe-apply-btn'));

    // Close drawer and verify saved outfit appears in Lookbook
    fireEvent.click(screen.getByLabelText('Close AI Stylist'));
    expect(screen.getByTestId('lookbook-outfit-list')).toBeInTheDocument();
    expect(screen.getByText('Rainy Espresso Meeting')).toBeInTheDocument();
  });

  it('handles connection-required silently without redundant error toast or button label rewrite', async () => {
    requireNimiRuntimeMock.mockResolvedValue({
      ok: false,
      reason: 'disconnected',
      reasonCode: 'NIMI_CONNECTION_REQUIRED',
      prompted: true,
      slotId: 'stylist',
    });

    render(<App />);
    fireEvent.click(screen.getByTestId('nimi-wardrobe-ai-btn'));
    fireEvent.click(screen.getByTestId('nimi-wardrobe-ai-run-btn'));

    await waitFor(() => {
      expect(requireNimiRuntimeMock).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'ai',
          slotId: 'stylist',
        }),
      );
    });

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByTestId('nimi-wardrobe-ai-run-btn')).toHaveTextContent('Style Outfit');
  });

  it('preserves wardrobe items, logged wears, and stylist prompt across transient disconnect while aborting active streams', async () => {
    const scopeController = new AbortController();
    const cancelMock = vi.fn().mockResolvedValue(undefined);
    const streamGate: { release?: () => void } = {};

    requireNimiRuntimeMock.mockResolvedValue({
      ok: true,
      scope: {
        signal: scopeController.signal,
        client: {
          ai: {
            text: {
              streamTurn: vi.fn().mockResolvedValue({
                cancel: cancelMock,
                async *[Symbol.asyncIterator]() {
                  yield { type: 'delta', text: 'Drafting rain-ready layers...' };
                  await new Promise<void>((resolve) => {
                    streamGate.release = resolve;
                  });
                },
              }),
            },
          },
        },
      },
    });

    render(<App />);

    // Log a wear on the trench first
    expect(screen.getByTestId('wear-count-item-trench-tan')).toHaveTextContent('24 wears');
    fireEvent.click(screen.getByTestId('wear-item-btn-item-trench-tan'));
    expect(screen.getByTestId('wear-count-item-trench-tan')).toHaveTextContent('25 wears');

    // Open AI Stylist, type a custom prompt, start streaming
    fireEvent.click(screen.getByTestId('nimi-wardrobe-ai-btn'));
    const customPrompt = 'Misty 12°C architecture studio critique';
    fireEvent.change(screen.getByTestId('nimi-wardrobe-ai-prompt'), {
      target: { value: customPrompt },
    });
    fireEvent.click(screen.getByTestId('nimi-wardrobe-ai-run-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('nimi-wardrobe-ai-stop-btn')).toBeInTheDocument();
    });

    // Simulate transient Nimi disconnect (scope: null, retained: true)
    mockShellEl?.dispatchEvent(
      new CustomEvent('nimi:scope-change', {
        detail: {
          scope: null,
          viewKey: 'view-1',
          retained: true,
          reason: 'transient-disconnect',
        },
      }),
    );
    streamGate.release?.();

    await waitFor(() => {
      expect(cancelMock).toHaveBeenCalled();
      expect(screen.queryByTestId('nimi-wardrobe-ai-stop-btn')).not.toBeInTheDocument();
    });

    // User's prompt and wardrobe edits MUST remain completely intact!
    expect(screen.getByTestId('nimi-wardrobe-ai-prompt')).toHaveValue(customPrompt);
    fireEvent.click(screen.getByLabelText('Close AI Stylist'));
    expect(screen.getByTestId('wear-count-item-trench-tan')).toHaveTextContent('25 wears');
    expect(screen.getByText('Double-Breasted Rain Trench')).toBeInTheDocument();
  });
});
