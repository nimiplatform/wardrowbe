import { useMemo, useState } from 'react';
import {
  Droplets,
  Heart,
  Plus,
  Search,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  calculateEffectiveCpw,
  calculateExactCpw,
  formatCurrency,
  isUnderutilizedItem,
  itemNeedsWash,
} from '@/domain/analytics';
import type { WardrobeItem } from '@/domain/types';
import {
  CATEGORY_BUCKETS,
  CLOTHING_COLORS,
  SEASON_VALUES,
  colorLabel,
  colorSwatch,
  formatSlug,
  roleToCategoryBucket,
  type ClothingColorValue,
  type SeasonValue,
  type WardrobeCategoryBucket,
} from '@/domain/vocabulary';
import { GarmentIllustration } from './GarmentIllustration';

type SortKey = 'most-worn' | 'highest-cpw' | 'lowest-cpw' | 'recent' | 'name';

interface WardrobeGridProps {
  items: readonly WardrobeItem[];
  currency: string;
  photos: Record<string, string>;
  onAddItem: () => void;
  onInspectItem: (item: WardrobeItem) => void;
  onLogWear: (itemId: string) => void;
  onToggleFavorite: (itemId: string) => void;
  onMarkWashed: (itemId: string) => void;
}

export function WardrobeGrid({
  items,
  currency,
  photos,
  onAddItem,
  onInspectItem,
  onLogWear,
  onToggleFavorite,
  onMarkWashed,
}: WardrobeGridProps) {
  const [search, setSearch] = useState('');
  const [bucket, setBucket] = useState<WardrobeCategoryBucket>('all');
  const [season, setSeason] = useState<SeasonValue | 'all'>('all');
  const [colorFilter, setColorFilter] = useState<ClothingColorValue | 'all'>('all');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [onlyNeedsWash, setOnlyNeedsWash] = useState(false);
  const [onlyUnderutilized, setOnlyUnderutilized] = useState(false);
  const [sortBy, setSortBy] = useState<SortKey>('most-worn');

  const activeItems = useMemo(() => items.filter((item) => !item.archived), [items]);

  const presentColors = useMemo(() => {
    const counts = new Map<ClothingColorValue, number>();
    for (const item of activeItems) {
      counts.set(item.primaryColor, (counts.get(item.primaryColor) ?? 0) + 1);
    }
    return CLOTHING_COLORS.filter((c) => (counts.get(c.value) ?? 0) > 0);
  }, [activeItems]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return activeItems
      .filter((item) => {
        if (bucket !== 'all' && roleToCategoryBucket(item.type) !== bucket) return false;
        if (season !== 'all' && !item.seasons.includes(season) && !item.seasons.includes('all-season')) {
          return false;
        }
        if (colorFilter !== 'all' && item.primaryColor !== colorFilter && !item.colors.includes(colorFilter)) {
          return false;
        }
        if (onlyFavorites && !item.favorite) return false;
        if (onlyNeedsWash && !itemNeedsWash(item)) return false;
        if (onlyUnderutilized && !isUnderutilizedItem(item)) return false;
        if (query) {
          const hay = [
            item.name,
            item.brand ?? '',
            item.type,
            item.subtype ?? '',
            item.material,
            item.primaryColor,
            item.notes ?? '',
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(query)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'most-worn') return b.wearCount - a.wearCount;
        if (sortBy === 'highest-cpw') {
          return (calculateEffectiveCpw(b) ?? -1) - (calculateEffectiveCpw(a) ?? -1);
        }
        if (sortBy === 'lowest-cpw') {
          return (calculateExactCpw(a) ?? Number.POSITIVE_INFINITY) - (calculateExactCpw(b) ?? Number.POSITIVE_INFINITY);
        }
        if (sortBy === 'name') return a.name.localeCompare(b.name);
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [activeItems, bucket, season, colorFilter, onlyFavorites, onlyNeedsWash, onlyUnderutilized, search, sortBy]);

  const hasActiveFilters =
    Boolean(search.trim()) ||
    bucket !== 'all' ||
    season !== 'all' ||
    colorFilter !== 'all' ||
    onlyFavorites ||
    onlyNeedsWash ||
    onlyUnderutilized;

  const resetFilters = () => {
    setSearch('');
    setBucket('all');
    setSeason('all');
    setColorFilter('all');
    setOnlyFavorites(false);
    setOnlyNeedsWash(false);
    setOnlyUnderutilized(false);
  };

  return (
    <div className="space-y-5">
      {/* Top toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-editorial text-2xl font-semibold tracking-tight">Closet Archive</h1>
          <p className="text-sm wb-muted">
            {filtered.length} of {activeItems.length} garments shown
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-64 sm:flex-initial">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 wb-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search garments, fabrics, brands..."
              data-testid="wardrobe-search-input"
              className="w-full rounded-lg border wb-surface py-2 pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-stone-400/50"
            />
          </div>

          <select
            aria-label="Sort garments"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            className="rounded-lg border wb-surface px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-stone-400/50"
          >
            <option value="most-worn">Most Worn</option>
            <option value="highest-cpw">Highest CPW</option>
            <option value="lowest-cpw">Lowest CPW</option>
            <option value="recent">Recently Added</option>
            <option value="name">Name (A–Z)</option>
          </select>

          <button
            type="button"
            onClick={onAddItem}
            data-testid="add-item-btn"
            className="wb-btn-primary inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium transition-opacity cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Add Garment
          </button>
        </div>
      </div>

      {/* Category & quick filters */}
      <div className="space-y-3 rounded-xl border wb-surface p-3.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORY_BUCKETS.map((entry) => {
            const active = bucket === entry.id;
            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => setBucket(entry.id)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'wb-btn-primary'
                    : 'wb-surface-alt wb-muted hover:text-[var(--wb-ink)]'
                }`}
              >
                {entry.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by season"
              value={season}
              onChange={(e) => setSeason(e.target.value as SeasonValue | 'all')}
              className="rounded-md border wb-surface px-2.5 py-1 text-xs"
            >
              <option value="all">All Seasons</option>
              {SEASON_VALUES.map((s) => (
                <option key={s} value={s}>
                  {formatSlug(s)}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setOnlyFavorites((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                onlyFavorites ? 'border-rose-400 bg-rose-500/10 text-rose-700 dark:text-rose-300' : 'wb-surface wb-muted'
              }`}
            >
              <Heart className="h-3.5 w-3.5" />
              Favorites
            </button>

            <button
              type="button"
              onClick={() => setOnlyNeedsWash((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                onlyNeedsWash ? 'border-sky-400 bg-sky-500/10 text-sky-700 dark:text-sky-300' : 'wb-surface wb-muted'
              }`}
            >
              <Droplets className="h-3.5 w-3.5" />
              Needs Wash
            </button>

            <button
              type="button"
              onClick={() => setOnlyUnderutilized((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                onlyUnderutilized ? 'border-amber-400 bg-amber-500/10 text-amber-800 dark:text-amber-300' : 'wb-surface wb-muted'
              }`}
            >
              <TrendingUp className="h-3.5 w-3.5" />
              High CPW / Rare
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs wb-muted hover:text-[var(--wb-ink)] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
                Clear
              </button>
            )}
          </div>

          {/* Color swatches */}
          <div className="flex flex-wrap items-center gap-1.5" aria-label="Filter by color">
            {presentColors.map((entry) => {
              const selected = colorFilter === entry.value;
              return (
                <button
                  key={entry.value}
                  type="button"
                  title={entry.label}
                  aria-label={`Color ${entry.label}`}
                  onClick={() => setColorFilter(selected ? 'all' : entry.value)}
                  className={`h-5 w-5 rounded-full border transition-transform cursor-pointer ${
                    selected ? 'scale-110 ring-2 ring-[var(--wb-ink)] ring-offset-2 ring-offset-[var(--wb-surface)]' : 'hover:scale-105'
                  }`}
                  style={{ backgroundColor: entry.hex }}
                />
              );
            })}
          </div>
        </div>
      </div>

      {/* Garment Grid */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed wb-surface py-16 text-center">
          <Sparkles className="mb-3 h-7 w-7 wb-muted" />
          <p className="font-editorial text-lg font-medium">No matching garments</p>
          <p className="mt-1 max-w-sm text-sm wb-muted">
            Adjust your filters or add a new piece to your digital wardrobe.
          </p>
          <div className="mt-4 flex gap-2">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="rounded-lg border wb-surface px-3.5 py-2 text-sm font-medium cursor-pointer"
              >
                Reset Filters
              </button>
            )}
            <button
              type="button"
              onClick={onAddItem}
              className="wb-btn-primary rounded-lg px-3.5 py-2 text-sm font-medium cursor-pointer"
            >
              Add Garment
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((item) => {
            const exactCpw = calculateExactCpw(item);
            const washDue = itemNeedsWash(item);
            const underused = isUnderutilizedItem(item);
            const photoUrl = item.photoId ? photos[item.photoId] : undefined;

            return (
              <article
                key={item.id}
                data-testid={`wardrobe-card-${item.id}`}
                className="group flex flex-col overflow-hidden rounded-xl border wb-surface transition-shadow hover:shadow-md"
              >
                <div className="relative p-3 pb-0">
                  <button
                    type="button"
                    onClick={() => onInspectItem(item)}
                    className="block w-full text-left cursor-pointer"
                  >
                    <GarmentIllustration item={item} photoDataUrl={photoUrl} size="md" />
                  </button>

                  <button
                    type="button"
                    aria-label={item.favorite ? `Unfavorite ${item.name}` : `Favorite ${item.name}`}
                    onClick={() => onToggleFavorite(item.id)}
                    className="absolute right-5 top-5 rounded-full border wb-surface/90 p-1.5 shadow-xs transition-transform hover:scale-105 cursor-pointer"
                  >
                    <Heart
                      className={`h-3.5 w-3.5 ${
                        item.favorite ? 'fill-rose-500 text-rose-500' : 'wb-muted'
                      }`}
                    />
                  </button>

                  <div className="absolute left-5 top-5 flex flex-col gap-1">
                    {washDue && (
                      <button
                        type="button"
                        onClick={() => onMarkWashed(item.id)}
                        title="Click to mark washed"
                        className="inline-flex items-center gap-1 rounded-full bg-sky-600 px-2 py-0.5 text-[10px] font-semibold text-white shadow-xs cursor-pointer hover:bg-sky-700"
                      >
                        <Droplets className="h-2.5 w-2.5" />
                        Needs Wash
                      </button>
                    )}
                    {underused && (
                      <span className="inline-flex items-center rounded-full bg-amber-600/90 px-2 py-0.5 text-[10px] font-semibold text-white shadow-xs">
                        Underworn
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-1 flex-col p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onInspectItem(item)}
                      className="text-left cursor-pointer"
                    >
                      <h2 className="line-clamp-1 text-sm font-semibold leading-snug group-hover:underline">
                        {item.name}
                      </h2>
                      <p className="mt-0.5 text-xs wb-muted">
                        {item.brand ? `${item.brand} · ` : ''}
                        {formatSlug(item.type)} · {formatSlug(item.material)}
                      </p>
                    </button>
                    <span
                      title={colorLabel(item.primaryColor)}
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded-full border"
                      style={{ backgroundColor: colorSwatch(item.primaryColor) }}
                    />
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t pt-2.5 text-xs tabular-nums">
                    <div>
                      <span className="font-semibold" data-testid={`wear-count-${item.id}`}>
                        {item.wearCount} {item.wearCount === 1 ? 'wear' : 'wears'}
                      </span>
                      <span className="mx-1.5 wb-muted">·</span>
                      <span className="wb-muted">
                        {exactCpw !== null
                          ? `${formatCurrency(exactCpw, currency)}/wear`
                          : item.purchasePrice
                            ? `Unworn (${formatCurrency(item.purchasePrice, currency)})`
                            : 'No price'}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onLogWear(item.id)}
                      data-testid={`wear-item-btn-${item.id}`}
                      className="rounded-md border wb-surface-alt px-2 py-1 text-[11px] font-medium transition-colors hover:bg-[var(--wb-ink)] hover:text-[var(--wb-bg)] cursor-pointer"
                    >
                      +1 Wear
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
