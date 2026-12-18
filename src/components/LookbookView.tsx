import { useMemo, useState } from 'react';
import {
  Briefcase,
  Check,
  CheckCircle2,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { calculateExactCpw, formatCurrency } from '@/domain/analytics';
import type { SavedOutfit, TripCapsule, WardrobeItem } from '@/domain/types';
import {
  FEATURED_OCCASIONS,
  SEASON_VALUES,
  colorSwatch,
  formatSlug,
  type OccasionValue,
  type SeasonValue,
} from '@/domain/vocabulary';
import { GarmentIllustration } from './GarmentIllustration';

interface LookbookViewProps {
  items: readonly WardrobeItem[];
  outfits: readonly SavedOutfit[];
  capsules: readonly TripCapsule[];
  currency: string;
  photos: Record<string, string>;
  highlightedOutfitId?: string | null;
  onWearOutfit: (outfitId: string) => void;
  onCreateOutfit: (input: {
    name: string;
    occasion: OccasionValue;
    season: SeasonValue;
    weatherNote?: string;
    itemIds: string[];
    notes?: string;
  }) => void;
  onDeleteOutfit: (outfitId: string) => void;
  onToggleCapsulePacked: (capsuleId: string, itemId: string) => void;
  onDeleteCapsule: (capsuleId: string) => void;
  onOpenStylist: (mode: 'outfit' | 'capsule') => void;
}

export function LookbookView({
  items,
  outfits,
  capsules,
  currency,
  photos,
  highlightedOutfitId,
  onWearOutfit,
  onCreateOutfit,
  onDeleteOutfit,
  onToggleCapsulePacked,
  onDeleteCapsule,
  onOpenStylist,
}: LookbookViewProps) {
  const [section, setSection] = useState<'outfits' | 'capsules'>('outfits');
  const [builderOpen, setBuilderOpen] = useState(false);
  const [justWornId, setJustWornId] = useState<string | null>(null);

  // Manual outfit builder state
  const [draftName, setDraftName] = useState('');
  const [draftOccasion, setDraftOccasion] = useState<OccasionValue>('smart-casual');
  const [draftSeason, setDraftSeason] = useState<SeasonValue>('all-season');
  const [draftWeather, setDraftWeather] = useState('');
  const [draftNotes, setDraftNotes] = useState('');
  const [draftItemIds, setDraftItemIds] = useState<string[]>([]);

  const itemById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);

  const handleWear = (outfitId: string) => {
    onWearOutfit(outfitId);
    setJustWornId(outfitId);
    window.setTimeout(() => setJustWornId((cur) => (cur === outfitId ? null : cur)), 2000);
  };

  const handleSaveManualOutfit = (event: React.FormEvent) => {
    event.preventDefault();
    if (draftItemIds.length === 0) return;
    onCreateOutfit({
      name: draftName.trim() || `${formatSlug(draftOccasion)} Look`,
      occasion: draftOccasion,
      season: draftSeason,
      weatherNote: draftWeather.trim() || undefined,
      itemIds: draftItemIds,
      notes: draftNotes.trim() || undefined,
    });
    setDraftName('');
    setDraftWeather('');
    setDraftNotes('');
    setDraftItemIds([]);
    setBuilderOpen(false);
  };

  const toggleDraftItem = (itemId: string) => {
    setDraftItemIds((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId],
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-editorial text-2xl font-semibold tracking-tight">Lookbook &amp; Capsules</h1>
          <p className="text-sm wb-muted">
            {outfits.length} saved {outfits.length === 1 ? 'outfit' : 'outfits'} · {capsules.length}{' '}
            travel {capsules.length === 1 ? 'capsule' : 'capsules'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border wb-surface p-0.5 text-xs font-medium">
            <button
              type="button"
              onClick={() => setSection('outfits')}
              className={`rounded-md px-3 py-1.5 cursor-pointer ${
                section === 'outfits' ? 'wb-btn-primary' : 'wb-muted'
              }`}
            >
              Outfits ({outfits.length})
            </button>
            <button
              type="button"
              onClick={() => setSection('capsules')}
              className={`rounded-md px-3 py-1.5 cursor-pointer ${
                section === 'capsules' ? 'wb-btn-primary' : 'wb-muted'
              }`}
            >
              Trip Capsules ({capsules.length})
            </button>
          </div>

          <button
            type="button"
            onClick={() => setBuilderOpen(true)}
            data-testid="new-outfit-btn"
            className="wb-btn-primary inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            New Outfit
          </button>
        </div>
      </div>

      {section === 'outfits' ? (
        outfits.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed wb-surface py-16 text-center">
            <Sparkles className="mb-3 h-7 w-7 wb-muted" />
            <p className="font-editorial text-lg font-medium">No saved outfits yet</p>
            <p className="mt-1 max-w-sm text-sm wb-muted">
              Assemble an outfit manually or ask AI Stylist to style one from your closet.
            </p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setBuilderOpen(true)}
                className="rounded-lg border wb-surface px-3.5 py-2 text-sm font-medium cursor-pointer"
              >
                Build Manually
              </button>
              <button
                type="button"
                onClick={() => onOpenStylist('outfit')}
                className="wb-btn-primary rounded-lg px-3.5 py-2 text-sm font-medium cursor-pointer"
              >
                Open AI Stylist
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2" data-testid="lookbook-outfit-list">
            {outfits.map((outfit) => {
              const resolvedItems = outfit.itemIds
                .map((id) => itemById.get(id))
                .filter((item): item is WardrobeItem => Boolean(item));
              const totalOutfitValue = resolvedItems.reduce((sum, item) => sum + (item.purchasePrice ?? 0), 0);
              const cpwValues = resolvedItems
                .map((item) => calculateExactCpw(item))
                .filter((val): val is number => val !== null);
              const avgOutfitCpw =
                cpwValues.length > 0
                  ? cpwValues.reduce((sum, val) => sum + val, 0) / cpwValues.length
                  : null;
              const isHighlighted = highlightedOutfitId === outfit.id;

              return (
                <article
                  key={outfit.id}
                  data-testid={`lookbook-outfit-${outfit.id}`}
                  className={`flex flex-col rounded-xl border wb-surface p-4 transition-all ${
                    isHighlighted ? 'ring-2 ring-[var(--wb-warm)] shadow-md' : 'hover:shadow-sm'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-editorial text-lg font-semibold leading-tight">{outfit.name}</h2>
                        {outfit.source === 'ai-stylist' && (
                          <span className="inline-flex items-center gap-1 rounded-full wb-surface-alt px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide wb-muted">
                            <Sparkles className="h-2.5 w-2.5" />
                            AI Stylist
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs wb-muted">
                        {formatSlug(outfit.occasion)} · {formatSlug(outfit.season)}
                        {outfit.weatherNote ? ` · ${outfit.weatherNote}` : ''}
                      </p>
                    </div>

                    <button
                      type="button"
                      aria-label={`Delete outfit ${outfit.name}`}
                      onClick={() => onDeleteOutfit(outfit.id)}
                      className="rounded-md p-1.5 wb-muted hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Garment strip */}
                  <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
                    {resolvedItems.map((item) => (
                      <div key={item.id} className="space-y-1">
                        <GarmentIllustration
                          item={item}
                          photoDataUrl={item.photoId ? photos[item.photoId] : undefined}
                          size="sm"
                          className="h-16 w-full"
                        />
                        <p className="line-clamp-1 text-[11px] font-medium leading-tight">{item.name}</p>
                      </div>
                    ))}
                  </div>

                  {outfit.notes && (
                    <p className="mt-3 text-xs leading-relaxed wb-muted">{outfit.notes}</p>
                  )}

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs">
                    <div className="flex items-center gap-3 tabular-nums wb-muted">
                      <span>{outfit.wearCount}× worn</span>
                      {totalOutfitValue > 0 && <span>{formatCurrency(totalOutfitValue, currency)} total</span>}
                      {avgOutfitCpw !== null && <span>Avg {formatCurrency(avgOutfitCpw, currency)}/wear</span>}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleWear(outfit.id)}
                      data-testid={`wear-outfit-btn-${outfit.id}`}
                      className="wb-btn-primary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer"
                    >
                      {justWornId === outfit.id ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          Logged Today
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Wear Today
                        </>
                      )}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )
      ) : capsules.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed wb-surface py-16 text-center">
          <Briefcase className="mb-3 h-7 w-7 wb-muted" />
          <p className="font-editorial text-lg font-medium">No trip capsules yet</p>
          <p className="mt-1 max-w-sm text-sm wb-muted">
            Use AI Stylist in Trip Capsule mode to build a compact carry-on list from your actual garments.
          </p>
          <button
            type="button"
            onClick={() => onOpenStylist('capsule')}
            className="wb-btn-primary mt-4 rounded-lg px-3.5 py-2 text-sm font-medium cursor-pointer"
          >
            Build Trip Capsule
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2" data-testid="lookbook-capsule-list">
          {capsules.map((capsule) => {
            const resolved = capsule.itemIds
              .map((id) => itemById.get(id))
              .filter((item): item is WardrobeItem => Boolean(item));
            const packedCount = capsule.packedItemIds.length;
            const progress = resolved.length > 0 ? Math.round((packedCount / resolved.length) * 100) : 0;

            return (
              <article key={capsule.id} className="rounded-xl border wb-surface p-4 space-y-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-editorial text-lg font-semibold">{capsule.name}</h2>
                    <p className="text-xs wb-muted">
                      {capsule.destination} · {capsule.days} days · {capsule.climate}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Delete capsule ${capsule.name}`}
                    onClick={() => onDeleteCapsule(capsule.id)}
                    className="rounded-md p-1.5 wb-muted hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div>
                  <div className="mb-1 flex justify-between text-xs tabular-nums">
                    <span className="font-medium">
                      Packing checklist ({packedCount}/{resolved.length} packed)
                    </span>
                    <span className="wb-muted">{progress}%</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full wb-surface-alt">
                    <div
                      className="h-full rounded-full bg-[var(--wb-ink)] transition-all"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {resolved.map((item) => {
                    const packed = capsule.packedItemIds.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onToggleCapsulePacked(capsule.id, item.id)}
                        className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs transition-colors cursor-pointer ${
                          packed ? 'wb-surface-alt opacity-70' : 'wb-surface hover:wb-surface-alt'
                        }`}
                      >
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                            packed ? 'wb-btn-primary border-transparent' : ''
                          }`}
                        >
                          {packed && <Check className="h-3 w-3" />}
                        </span>
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full border"
                          style={{ backgroundColor: colorSwatch(item.primaryColor) }}
                        />
                        <span className={`truncate ${packed ? 'line-through' : 'font-medium'}`}>
                          {item.name}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {capsule.outfitIdeas.length > 0 && (
                  <div className="rounded-lg wb-surface-alt p-3 space-y-1">
                    <p className="text-[11px] font-semibold uppercase tracking-wide wb-muted">
                      Mix &amp; Match Looks
                    </p>
                    <ul className="space-y-1 text-xs">
                      {capsule.outfitIdeas.map((idea, idx) => (
                        <li key={idx} className="leading-snug">
                          • {idea}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {capsule.notes && <p className="text-xs wb-muted">{capsule.notes}</p>}
              </article>
            );
          })}
        </div>
      )}

      {/* Manual Outfit Builder Modal */}
      {builderOpen && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label="Create new outfit"
        >
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border wb-surface shadow-2xl">
            <div className="flex items-center justify-between border-b px-5 py-4">
              <h2 className="font-editorial text-xl font-semibold">Compose Outfit</h2>
              <button
                type="button"
                onClick={() => setBuilderOpen(false)}
                aria-label="Close outfit composer"
                className="rounded-lg p-1.5 wb-muted hover:wb-surface-alt cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveManualOutfit} className="flex-1 overflow-y-auto wb-scrollbar p-5 space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium wb-muted">Outfit Name</label>
                  <input
                    required
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    placeholder="e.g., Crisp Studio Layers"
                    className="w-full rounded-lg border wb-surface px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium wb-muted">Weather Note</label>
                  <input
                    value={draftWeather}
                    onChange={(e) => setDraftWeather(e.target.value)}
                    placeholder="e.g., 16°C · Breezy"
                    className="w-full rounded-lg border wb-surface px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium wb-muted">Occasion</label>
                  <select
                    value={draftOccasion}
                    onChange={(e) => setDraftOccasion(e.target.value as OccasionValue)}
                    className="w-full rounded-lg border wb-surface px-2.5 py-2 text-sm"
                  >
                    {FEATURED_OCCASIONS.map((occ) => (
                      <option key={occ} value={occ}>
                        {formatSlug(occ)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium wb-muted">Season</label>
                  <select
                    value={draftSeason}
                    onChange={(e) => setDraftSeason(e.target.value as SeasonValue)}
                    className="w-full rounded-lg border wb-surface px-2.5 py-2 text-sm"
                  >
                    {SEASON_VALUES.map((s) => (
                      <option key={s} value={s}>
                        {formatSlug(s)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <p className="mb-2 text-xs font-medium wb-muted">
                  Select Garments ({draftItemIds.length} chosen)
                </p>
                <div className="grid max-h-60 grid-cols-2 gap-2 overflow-y-auto wb-scrollbar pr-1 sm:grid-cols-3">
                  {items
                    .filter((item) => !item.archived)
                    .map((item) => {
                      const selected = draftItemIds.includes(item.id);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => toggleDraftItem(item.id)}
                          className={`flex items-center gap-2 rounded-lg border p-2 text-left text-xs transition-all cursor-pointer ${
                            selected ? 'border-[var(--wb-ink)] ring-1 ring-[var(--wb-ink)] wb-surface-alt' : 'wb-surface'
                          }`}
                        >
                          <span
                            className="h-3.5 w-3.5 shrink-0 rounded-full border"
                            style={{ backgroundColor: colorSwatch(item.primaryColor) }}
                          />
                          <span className="truncate font-medium">{item.name}</span>
                        </button>
                      );
                    })}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium wb-muted">Styling Notes</label>
                <textarea
                  rows={2}
                  value={draftNotes}
                  onChange={(e) => setDraftNotes(e.target.value)}
                  placeholder="Optional layering or accessory note..."
                  className="w-full rounded-lg border wb-surface px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 border-t pt-4">
                <button
                  type="button"
                  onClick={() => setBuilderOpen(false)}
                  className="rounded-lg border wb-surface px-4 py-2 text-sm font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={draftItemIds.length === 0}
                  className="wb-btn-primary rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-40 cursor-pointer"
                >
                  Save to Lookbook
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
