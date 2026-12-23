import { Send, Sparkles, Square, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { SLOT_STYLIST } from '../nimi/runtime';
import {
  streamStylistAdvice,
  STYLIST_QUICK_PROMPTS,
  STYLIST_SAFETY_NOTICE,
} from '../nimi/stylist';
import type { WardrobeLiveSnapshot } from '../wardrobe/types';

interface AiStylistDrawerProps {
  readonly open: boolean;
  readonly snapshot: WardrobeLiveSnapshot | null;
  readonly serverOrigin: string | null;
  readonly sessionRevision: number;
  readonly onClose: () => void;
}

export function AiStylistDrawer({
  open,
  snapshot,
  serverOrigin,
  sessionRevision,
  onClose,
}: AiStylistDrawerProps) {
  const [prompt, setPrompt] = useState('');
  const [responseText, setResponseText] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [streaming, setStreaming] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setStreaming(false);
    setResponseText('');
    setStatusMessage(null);
  }, [sessionRevision]);

  useEffect(() => () => abortRef.current?.abort(), []);

  if (!open) return null;

  const runPrompt = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || streaming) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setStreaming(true);
    setStatusMessage(null);
    setResponseText('');

    const result = await streamStylistAdvice({
      prompt: trimmed,
      snapshot,
      serverOrigin,
      signal: controller.signal,
      onDelta: (_chunk, fullText) => setResponseText(fullText),
    });

    if (abortRef.current === controller) {
      abortRef.current = null;
      setStreaming(false);
    }

    if (result.status === 'connection-required') {
      setStatusMessage('Connect Nimi PC in the top shell bar to run the AI Outfit Planner.');
    } else if (result.status === 'failed') {
      setStatusMessage(result.message);
    } else if (result.status === 'canceled') {
      setStatusMessage('AI request canceled.');
    }
  };

  return (
    <aside
      aria-label="AI Outfit Planner"
      className="fixed inset-y-0 right-0 z-40 flex w-full max-w-md flex-col border-l wb-surface shadow-xl"
    >
      <div className="flex items-center justify-between border-b px-4 py-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[var(--wb-warm)]" />
          <span className="text-sm font-semibold">AI Outfit Planner</span>
        </div>
        <div className="flex items-center gap-2">
          <nimi-model-pill slot-id={SLOT_STYLIST}></nimi-model-pill>
          <button type="button" onClick={onClose} aria-label="Close AI Outfit Planner" className="p-1">
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="border-b wb-surface-alt px-4 py-2.5 text-xs wb-muted">
        {STYLIST_SAFETY_NOTICE}
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        <div className="mb-4 flex flex-wrap gap-2">
          {STYLIST_QUICK_PROMPTS.map((item) => (
            <button
              key={item.id}
              type="button"
              disabled={streaming}
              onClick={() => {
                setPrompt(item.prompt);
                void runPrompt(item.prompt);
              }}
              className="rounded-lg border wb-surface-alt px-2.5 py-1.5 text-left text-xs font-medium disabled:opacity-50"
            >
              {item.label}
            </button>
          ))}
        </div>

        {statusMessage ? (
          <div className="mb-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs">
            {statusMessage}
          </div>
        ) : null}

        {responseText ? (
          <div className="whitespace-pre-wrap rounded-xl border wb-surface-alt p-3.5 text-xs leading-relaxed">
            {responseText}
          </div>
        ) : (
          <p className="text-xs wb-muted">
            Ask for weather-aware outfits, travel capsules, or styling ideas for under-worn items.
          </p>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void runPrompt(prompt);
        }}
        className="border-t p-3"
      >
        <div className="flex items-end gap-2">
          <textarea
            rows={2}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ask for an outfit plan or capsule packing list..."
            className="flex-1 resize-none rounded-lg border bg-transparent px-3 py-2 text-xs outline-none"
          />
          {streaming ? (
            <button
              type="button"
              onClick={() => abortRef.current?.abort()}
              className="inline-flex h-9 items-center gap-1 rounded-lg bg-red-600 px-3 text-xs font-medium text-white"
            >
              <Square className="h-3.5 w-3.5" />
              Stop
            </button>
          ) : (
            <button
              type="submit"
              disabled={!prompt.trim()}
              className="inline-flex h-9 items-center gap-1 rounded-lg wb-btn-primary px-3 text-xs font-medium disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              Plan
            </button>
          )}
        </div>
      </form>
    </aside>
  );
}
