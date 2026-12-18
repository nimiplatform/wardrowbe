import { useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  Check,
  Loader2,
  Sparkles,
  Square,
  TrendingUp,
  X,
} from 'lucide-react';
import { calculateExactCpw, formatCurrency } from '@/domain/analytics';
import type { WardrobeItem } from '@/domain/types';
import { colorSwatch, formatSlug } from '@/domain/vocabulary';
import {
  STYLIST_SLOT_ID,
  runWardrobeStylist,
  type ParsedCapsuleProposal,
  type ParsedOutfitProposal,
  type ParsedStylistResult,
  type StylistMode,
} from '@/nimi/stylist-service';
import { GarmentIllustration } from './GarmentIllustration';

interface StylistDrawerProps {
  open: boolean;
  mode: StylistMode;
  prompt: string;
  items: readonly WardrobeItem[];
  currency: string;
  photos: Record<string, string>;
  activeAbortRef: React.MutableRefObject<AbortController | null>;
  onModeChange: (mode: StylistMode) => void;
  onPromptChange: (prompt: string) => void;
  onClose: () => void;
  onApplyOutfit: (proposal: ParsedOutfitProposal) => void;
  onApplyCapsule: (proposal: ParsedCapsuleProposal) => void;
}

const PRESETS: Record<StylistMode, readonly string[]> = {
  outfit: [
    'Rainy 14°C client coffee meeting',
    'Crisp 10°C smart-casual office day',
    'Warm 23°C weekend gallery stroll',
    'Evening dinner date, polished minimal',
  ],
  capsule: [
    '4-day Tokyo autumn work & dinner trip, 13–19°C, carry-on only',
    '3-day coastal weekend getaway, breezy 18°C',
    '5-day business conference with casual evenings',
  ],
  'cpw-audit': [
    'Audit my highest cost-per-wear pieces and style a wearable rescue outfit for this week',
    'How can I dress down my formal high-CPW garments for everyday wear?',
  ],
};

const ACTION_LABEL: Record<StylistMode, string> = {
  outfit: 'Style Outfit',
  capsule: 'Build Capsule',
  'cpw-audit': 'Audit Closet',
};

export function StylistDrawer({
  open,
  mode,
  prompt,
  items,
  currency,
  photos,
  activeAbortRef,
  onModeChange,
  onPromptChange,
  onClose,
  onApplyOutfit,
  onApplyCapsule,
}: StylistDrawerProps) {
  const [preferUnderutilized, setPreferUnderutilized] = useState(true);
  const [excludeNeedsWash, setExcludeNeedsWash] = useState(true);
  const [streaming, setStreaming] = useState(false);
  const [streamText, setStreamText] = useState('');
  const [parsedResult, setParsedResult] = useState<ParsedStylistResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [savedFlag, setSavedFlag] = useState(false);

  const itemById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const stopGeneration = () => {
    activeAbortRef.current?.abort();
    activeAbortRef.current = null;
    setStreaming(false);
  };

  const handleRun = async (event?: React.FormEvent) => {
    event?.preventDefault();
    if (streaming) return;

    const controller = new AbortController();
    activeAbortRef.current = controller;
    setStreaming(true);
    setErrorMessage(null);
    setSavedFlag(false);
    setStreamText('');
    setParsedResult(null);

    try {
      const outcome = await runWardrobeStylist({
        mode,
        prompt,
        items,
        preferUnderutilized,
        excludeNeedsWash,
        signal: controller.signal,
        onDelta: (_chunk, fullText) => {
          setStreamText(fullText);
        },
      });

      if (outcome.kind === 'connection-required') {
        // Nimi Center handles guidance cleanly — show no redundant error toast.
        return;
      }
      if (outcome.kind === 'aborted') {
        return;
      }
      if (outcome.kind === 'error') {
        setErrorMessage(outcome.message);
        return;
      }
      setStreamText(outcome.text);
      setParsedResult(outcome.parsed);
    } finally {
      if (activeAbortRef.current === controller) {
        activeAbortRef.current = null;
      }
      setStreaming(false);
    }
  };

  const handleApply = () => {
    const proposal = parsedResult?.proposal;
    if (!proposal) return;
    if (proposal.kind === 'outfit') {
      onApplyOutfit(proposal);
    } else {
      onApplyCapsule(proposal);
    }
    setSavedFlag(true);
  };

  const proposal = parsedResult?.proposal ?? null;
  const resolvedProposalItems = proposal
    ? proposal.itemIds
        .map((id) => itemById.get(id))
        .filter((item): item is WardrobeItem => Boolean(item))
    : [];

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-black/45 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="AI Wardrobe Stylist"
      data-testid="nimi-wardrobe-ai-drawer"
    >
      <div className="flex h-full w-full max-w-xl flex-col border-l wb-surface shadow-2xl">
        {/* Drawer Header — the ONLY place <nimi-model-pill> is mounted */}
        <div className="flex items-center justify-between gap-3 border-b px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[var(--wb-warm)]" />
              <h2 className="font-editorial text-xl font-semibold">AI Stylist</h2>
            </div>
            <p className="text-xs wb-muted">
              Grounded strictly in your {items.filter((i) => !i.archived).length} wardrobe pieces
            </p>
          </div>

          <div className="flex items-center gap-2">
            <nimi-model-pill slot-id={STYLIST_SLOT_ID} />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close AI Stylist"
              className="rounded-lg p-1.5 wb-muted hover:wb-surface-alt cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Mode selector */}
        <div className="grid grid-cols-3 gap-1.5 border-b px-5 py-3 text-xs font-medium">
          <button
            type="button"
            onClick={() => onModeChange('outfit')}
            data-testid="stylist-mode-outfit"
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 transition-colors cursor-pointer ${
              mode === 'outfit' ? 'wb-btn-primary' : 'wb-surface-alt wb-muted hover:text-[var(--wb-ink)]'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Daily Outfit
          </button>
          <button
            type="button"
            onClick={() => onModeChange('capsule')}
            data-testid="stylist-mode-capsule"
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 transition-colors cursor-pointer ${
              mode === 'capsule' ? 'wb-btn-primary' : 'wb-surface-alt wb-muted hover:text-[var(--wb-ink)]'
            }`}
          >
            <Briefcase className="h-3.5 w-3.5" />
            Trip Capsule
          </button>
          <button
            type="button"
            onClick={() => onModeChange('cpw-audit')}
            data-testid="stylist-mode-cpw"
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 transition-colors cursor-pointer ${
              mode === 'cpw-audit' ? 'wb-btn-primary' : 'wb-surface-alt wb-muted hover:text-[var(--wb-ink)]'
            }`}
          >
            <TrendingUp className="h-3.5 w-3.5" />
            CPW Audit
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto wb-scrollbar p-5 space-y-5">
          <form onSubmit={(e) => void handleRun(e)} className="space-y-3">
            <div>
              <label htmlFor="stylist-prompt-input" className="mb-1.5 block text-xs font-medium wb-muted">
                {mode === 'capsule'
                  ? 'Destination, trip length & climate'
                  : mode === 'cpw-audit'
                    ? 'Cost-per-wear styling goal'
                    : 'Weather, occasion & mood'}
              </label>
              <textarea
                id="stylist-prompt-input"
                data-testid="nimi-wardrobe-ai-prompt"
                rows={3}
                value={prompt}
                onChange={(e) => onPromptChange(e.target.value)}
                placeholder={PRESETS[mode][0]}
                className="w-full rounded-xl border wb-surface px-3.5 py-2.5 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-stone-400/50"
              />
            </div>

            {/* Quick preset chips */}
            <div className="flex flex-wrap gap-1.5">
              {PRESETS[mode].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onPromptChange(preset)}
                  className="rounded-full border wb-surface-alt px-2.5 py-1 text-[11px] wb-muted hover:text-[var(--wb-ink)] cursor-pointer"
                >
                  {preset}
                </button>
              ))}
            </div>

            {/* Guardrail checkboxes */}
            <div className="flex flex-wrap items-center gap-4 text-xs wb-muted">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={preferUnderutilized}
                  onChange={(e) => setPreferUnderutilized(e.target.checked)}
                  className="rounded border"
                />
                Favor high-CPW / underworn pieces
              </label>
              {mode !== 'cpw-audit' && (
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={excludeNeedsWash}
                    onChange={(e) => setExcludeNeedsWash(e.target.checked)}
                    className="rounded border"
                  />
                  Skip garments needing wash
                </label>
              )}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="submit"
                disabled={streaming}
                data-testid="nimi-wardrobe-ai-run-btn"
                className="wb-btn-primary inline-flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium disabled:opacity-50 cursor-pointer"
              >
                {streaming ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Styling from your closet...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    {ACTION_LABEL[mode]}
                  </>
                )}
              </button>

              {streaming && (
                <button
                  type="button"
                  onClick={stopGeneration}
                  data-testid="nimi-wardrobe-ai-stop-btn"
                  className="inline-flex items-center gap-1.5 rounded-lg border wb-surface px-3.5 py-2.5 text-sm font-medium hover:wb-surface-alt cursor-pointer"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                  Stop
                </button>
              )}
            </div>
          </form>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-700 dark:text-rose-300"
            >
              {errorMessage}
            </div>
          )}

          {/* Streamed prose / rationale */}
          {(streamText || parsedResult?.prose) && (
            <div className="rounded-xl border wb-surface-alt p-4 space-y-2" data-testid="nimi-wardrobe-ai-output">
              <p className="text-[11px] font-semibold uppercase tracking-wide wb-muted">
                Stylist Notes
              </p>
              <div className="whitespace-pre-wrap text-sm leading-relaxed">
                {parsedResult ? parsedResult.prose : streamText}
              </div>
            </div>
          )}

          {/* Structured Proposal Preview + One-Click Apply */}
          {proposal && resolvedProposalItems.length > 0 && (
            <div
              className="rounded-xl border border-[var(--wb-ink)]/25 wb-surface p-4 space-y-3.5 shadow-xs"
              data-testid="nimi-wardrobe-proposal-card"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--wb-warm)]">
                    {proposal.kind === 'capsule' ? 'Matched Capsule List' : 'Matched Wardrobe Look'}
                  </p>
                  <h3 className="font-editorial text-lg font-semibold">{proposal.name}</h3>
                  <p className="text-xs wb-muted">
                    {proposal.kind === 'capsule'
                      ? `${proposal.destination} · ${proposal.days} days · ${proposal.climate}`
                      : `${formatSlug(proposal.occasion)} · ${formatSlug(proposal.season)}${proposal.weatherNote ? ` · ${proposal.weatherNote}` : ''}`}
                  </p>
                </div>
                <span className="rounded-full wb-surface-alt px-2.5 py-0.5 text-xs font-medium tabular-nums">
                  {resolvedProposalItems.length} pcs
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {resolvedProposalItems.map((item) => {
                  const cpw = calculateExactCpw(item);
                  return (
                    <div key={item.id} className="rounded-lg border wb-surface-alt p-2 space-y-1.5">
                      <GarmentIllustration
                        item={item}
                        photoDataUrl={item.photoId ? photos[item.photoId] : undefined}
                        size="sm"
                        className="h-16 w-full"
                      />
                      <div className="flex items-center gap-1.5">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full border"
                          style={{ backgroundColor: colorSwatch(item.primaryColor) }}
                        />
                        <p className="truncate text-xs font-medium">{item.name}</p>
                      </div>
                      <p className="text-[10px] wb-muted tabular-nums">
                        {item.wearCount}× · {cpw !== null ? `${formatCurrency(cpw, currency)}/wear` : 'Unworn'}
                      </p>
                    </div>
                  );
                })}
              </div>

              {proposal.kind === 'capsule' && proposal.outfitIdeas.length > 0 && (
                <ul className="space-y-1 rounded-lg wb-surface-alt p-3 text-xs">
                  {proposal.outfitIdeas.map((idea, idx) => (
                    <li key={idx}>• {idea}</li>
                  ))}
                </ul>
              )}

              <button
                type="button"
                onClick={handleApply}
                disabled={savedFlag}
                data-testid="nimi-wardrobe-apply-btn"
                className="wb-btn-primary inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium disabled:opacity-75 cursor-pointer"
              >
                {savedFlag ? (
                  <>
                    <Check className="h-4 w-4" />
                    {proposal.kind === 'capsule' ? 'Saved Capsule to Lookbook' : 'Saved Outfit to Lookbook'}
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    {proposal.kind === 'capsule' ? 'Save Capsule to Lookbook' : 'Save Outfit to Lookbook'}
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
