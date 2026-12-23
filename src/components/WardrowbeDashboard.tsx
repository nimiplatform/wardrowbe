import {
  AlertCircle,
  BarChart3,
  Check,
  CloudSun,
  Droplets,
  Layers,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  Shirt,
  Sparkles,
} from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { WardrowbeApiClient, WardrowbeApiError } from '../wardrobe/api';
import type { WardrowbeConnectionInfo, WardrobeLiveSnapshot } from '../wardrobe/types';

type WardrobeTab = 'items' | 'outfits' | 'analytics';

interface WardrowbeDashboardProps {
  readonly connection: WardrowbeConnectionInfo;
  readonly snapshot: WardrobeLiveSnapshot | null;
  readonly loading: boolean;
  readonly error: string | null;
  readonly transientNotice: string | null;
  readonly outfitDraftName: string;
  readonly onOutfitDraftNameChange: (value: string) => void;
  readonly onRefresh: () => Promise<void>;
  readonly onOpenAi: () => void;
  readonly onDisconnect: () => Promise<void>;
}

const OCCASIONS = ['casual', 'office', 'smart_casual', 'formal', 'sport', 'date', 'travel'] as const;

export function WardrowbeDashboard({
  connection,
  snapshot,
  loading,
  error,
  transientNotice,
  outfitDraftName,
  onOutfitDraftNameChange,
  onRefresh,
  onOpenAi,
  onDisconnect,
}: WardrowbeDashboardProps) {
  const client = useMemo(
    () => new WardrowbeApiClient({ proxyBaseUrl: connection.proxyBaseUrl }),
    [connection.proxyBaseUrl],
  );

  const [tab, setTab] = useState<WardrobeTab>('items');
  const [search, setSearch] = useState('');
  const [selectedType, setSelectedType] = useState<string>('all');
  const [studioOpen, setStudioOpen] = useState(false);
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const [outfitOccasion, setOutfitOccasion] = useState<string>('casual');
  const [markWornNow, setMarkWornNow] = useState(false);
  const [studioConfirmed, setStudioConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [mutationSuccess, setMutationSuccess] = useState<string | null>(null);

  const filteredItems = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return (snapshot?.items ?? []).filter((item) => {
      if (selectedType !== 'all' && item.type !== selectedType) return false;
      if (!needle) return true;
      return (
        item.name.toLowerCase().includes(needle) ||
        item.type.toLowerCase().includes(needle) ||
        (item.brand?.toLowerCase().includes(needle) ?? false) ||
        (item.primaryColor?.toLowerCase().includes(needle) ?? false)
      );
    });
  }, [snapshot?.items, search, selectedType]);

  const toggleItemSelection = (id: string) => {
    setSelectedItemIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleLogWear = async (itemId: string, itemName: string) => {
    setBusy(true);
    setMutationError(null);
    setMutationSuccess(null);
    try {
      const updated = await client.logItemWear(itemId, { occasion: 'casual' }, true);
      setMutationSuccess(`Logged wear for "${itemName}" (total wears: ${updated.wearCount}).`);
      await onRefresh();
    } catch (err) {
      setMutationError(
        err instanceof WardrowbeApiError
          ? `Wardrowbe API error (${err.statusCode}): ${err.message}`
          : err instanceof Error
            ? err.message
            : 'Unable to log wear.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleLogWash = async (itemId: string, itemName: string) => {
    setBusy(true);
    setMutationError(null);
    setMutationSuccess(null);
    try {
      await client.logItemWash(itemId, true);
      setMutationSuccess(`Marked "${itemName}" as washed on Wardrowbe.`);
      await onRefresh();
    } catch (err) {
      setMutationError(err instanceof Error ? err.message : 'Unable to log wash.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateOutfit = async (event: FormEvent) => {
    event.preventDefault();
    if (selectedItemIds.length === 0 || !studioConfirmed) return;
    setBusy(true);
    setMutationError(null);
    setMutationSuccess(null);
    try {
      const created = await client.createStudioOutfit(
        {
          items: selectedItemIds,
          occasion: outfitOccasion,
          name: outfitDraftName || undefined,
          markWorn: markWornNow,
        },
        true,
      );
      onOutfitDraftNameChange('');
      setSelectedItemIds([]);
      setStudioConfirmed(false);
      setStudioOpen(false);
      setMutationSuccess(`Saved outfit "${created.name ?? created.occasion}" to Wardrowbe.`);
      await onRefresh();
    } catch (err) {
      setMutationError(
        err instanceof WardrowbeApiError
          ? `Wardrowbe API error (${err.statusCode}): ${err.message}`
          : err instanceof Error
            ? err.message
            : 'Unable to save outfit.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleWearOutfitToday = async (outfitId: string, label: string) => {
    setBusy(true);
    setMutationError(null);
    try {
      await client.wearOutfitToday(outfitId, true);
      setMutationSuccess(`Logged wearing outfit "${label}" today.`);
      await onRefresh();
    } catch (err) {
      setMutationError(err instanceof Error ? err.message : 'Unable to log outfit wear.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b wb-surface px-5 py-3">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg wb-btn-primary">
            <Shirt className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-editorial text-base font-semibold">{connection.label}</span>
              {snapshot?.weather ? (
                <span className="inline-flex items-center gap-1 rounded-full wb-surface-alt px-2 py-0.5 text-[11px] wb-muted">
                  <CloudSun className="h-3 w-3" />
                  {Math.round(snapshot.weather.temperature)}°C · {snapshot.weather.condition}
                </span>
              ) : null}
            </div>
            <p className="text-[11px] wb-muted">
              {connection.serverOrigin}
              {snapshot?.user ? ` · ${snapshot.user.displayName}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void onRefresh()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => {
              setStudioConfirmed(false);
              setStudioOpen((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg wb-btn-primary px-3 py-1.5 text-xs font-medium"
          >
            <Plus className="h-3.5 w-3.5" />
            Log Outfit
          </button>
          <button
            type="button"
            onClick={onOpenAi}
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium"
          >
            <Sparkles className="h-3.5 w-3.5 text-[var(--wb-warm)]" />
            AI Planner
          </button>
          <button
            type="button"
            onClick={() => void onDisconnect()}
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium text-red-600"
          >
            <LogOut className="h-3.5 w-3.5" />
            Disconnect
          </button>
        </div>
      </header>

      {transientNotice ? (
        <div className="border-b border-amber-500/40 bg-amber-500/10 px-5 py-2 text-xs">
          {transientNotice}
        </div>
      ) : null}

      {error || mutationError ? (
        <div
          role="alert"
          className="flex items-center gap-2 border-b border-red-500/40 bg-red-500/10 px-5 py-2 text-xs text-red-600"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{mutationError ?? error}</span>
        </div>
      ) : null}

      {mutationSuccess ? (
        <div className="border-b border-emerald-500/40 bg-emerald-500/10 px-5 py-2 text-xs text-emerald-700">
          {mutationSuccess}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2 border-b wb-surface-alt px-5 py-2.5">
        <div className="flex items-center gap-1">
          {(
            [
              { id: 'items', label: `Items (${snapshot?.items.length ?? 0})`, icon: Shirt },
              { id: 'outfits', label: `Outfits (${snapshot?.outfits.length ?? 0})`, icon: Layers },
              { id: 'analytics', label: 'Analytics', icon: BarChart3 },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
                  active ? 'wb-btn-primary' : 'wb-muted'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        {tab === 'items' ? (
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 wb-muted" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search items..."
                className="rounded-lg border wb-surface py-1.5 pr-3 pl-8 text-xs outline-none"
              />
            </div>
            <select
              aria-label="Filter by garment type"
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="rounded-lg border wb-surface px-2.5 py-1.5 text-xs"
            >
              <option value="all">All categories</option>
              {(snapshot?.itemTypes ?? []).map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>
        ) : null}
      </div>

      {studioOpen ? (
        <form onSubmit={(e) => void handleCreateOutfit(e)} className="border-b wb-surface px-5 py-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-semibold">
              Compose Studio Outfit ({selectedItemIds.length} items selected)
            </span>
            <button type="button" onClick={() => setStudioOpen(false)} className="text-xs wb-muted">
              Cancel
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input
              type="text"
              value={outfitDraftName}
              onChange={(e) => onOutfitDraftNameChange(e.target.value)}
              placeholder="Outfit title (optional)"
              className="rounded-lg border bg-transparent px-3 py-1.5 text-xs outline-none"
            />
            <select
              value={outfitOccasion}
              onChange={(e) => setOutfitOccasion(e.target.value)}
              className="rounded-lg border wb-surface px-2.5 py-1.5 text-xs"
            >
              {OCCASIONS.map((occ) => (
                <option key={occ} value={occ}>
                  Occasion: {occ}
                </option>
              ))}
            </select>
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={markWornNow}
                onChange={(e) => setMarkWornNow(e.target.checked)}
              />
              Mark worn today
            </label>
          </div>
          <p className="mt-2 text-[11px] wb-muted">
            Click garment cards below to include or remove them from this outfit.
          </p>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={studioConfirmed}
                onChange={(e) => setStudioConfirmed(e.target.checked)}
              />
              Confirm saving this outfit to {connection.serverOrigin}
            </label>
            <button
              type="submit"
              disabled={busy || !studioConfirmed || selectedItemIds.length === 0}
              className="rounded-lg wb-btn-primary px-3.5 py-1.5 text-xs font-medium disabled:opacity-50"
            >
              {busy ? 'Saving...' : 'Save Studio Outfit'}
            </button>
          </div>
        </form>
      ) : null}

      <main className="min-h-0 flex-1 overflow-y-auto p-5">
        {tab === 'items' ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredItems.map((item) => {
              const picked = selectedItemIds.includes(item.id);
              return (
                <div
                  key={item.id}
                  className={`rounded-xl border wb-surface p-4 transition ${
                    picked ? 'ring-2 ring-[var(--wb-warm)]' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold">{item.name}</h3>
                      <p className="text-xs wb-muted">
                        {[item.type, item.primaryColor, item.brand].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                    {studioOpen ? (
                      <button
                        type="button"
                        onClick={() => toggleItemSelection(item.id)}
                        className={`rounded-md border px-2 py-1 text-[11px] font-medium ${
                          picked ? 'wb-btn-primary' : ''
                        }`}
                      >
                        {picked ? 'Picked' : 'Pick'}
                      </button>
                    ) : null}
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] wb-muted">
                    <span>Worn {item.wearCount}×</span>
                    {item.lastWornAt ? <span>· Last {item.lastWornAt}</span> : null}
                    {item.needsWash ? (
                      <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-amber-700">
                        Needs wash
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-3 flex items-center gap-2 border-t pt-3">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleLogWear(item.id, item.name)}
                      className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium disabled:opacity-50"
                    >
                      <Check className="h-3 w-3" />
                      Log Wear
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleLogWash(item.id, item.name)}
                      className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium disabled:opacity-50"
                    >
                      <Droplets className="h-3 w-3" />
                      Wash
                    </button>
                  </div>
                </div>
              );
            })}
            {!loading && filteredItems.length === 0 ? (
              <p className="col-span-full py-10 text-center text-xs wb-muted">
                No wardrobe items matched.
              </p>
            ) : null}
          </div>
        ) : null}

        {tab === 'outfits' ? (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {(snapshot?.outfits ?? []).map((outfit) => {
              const title = outfit.name ?? `${outfit.occasion} outfit`;
              return (
                <div key={outfit.id} className="rounded-xl border wb-surface p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold">{title}</h3>
                      <p className="text-xs capitalize wb-muted">
                        {outfit.occasion} · {outfit.status} · Worn {outfit.wearCount}×
                      </p>
                    </div>
                    {outfit.scheduledFor === null ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleWearOutfitToday(outfit.id, title)}
                        className="rounded-lg border px-2.5 py-1 text-xs font-medium disabled:opacity-50"
                      >
                        Wear Today
                      </button>
                    ) : (
                      <span className="rounded-lg wb-surface-alt px-2.5 py-1 text-[11px] wb-muted">
                        Worn {outfit.scheduledFor}
                      </span>
                    )}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {outfit.items.map((it) => (
                      <span
                        key={it.id}
                        className="rounded-full wb-surface-alt px-2.5 py-0.5 text-[11px]"
                      >
                        {it.name ?? it.type}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
            {!loading && (snapshot?.outfits.length ?? 0) === 0 ? (
              <p className="col-span-full py-10 text-center text-xs wb-muted">
                No saved outfits returned by Wardrowbe.
              </p>
            ) : null}
          </div>
        ) : null}

        {tab === 'analytics' ? (
          <div className="space-y-4">
            {snapshot?.analytics ? (
              <>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-xl border wb-surface p-4">
                    <div className="text-xs wb-muted">Total Items</div>
                    <div className="mt-1 text-xl font-semibold">{snapshot.analytics.totalItems}</div>
                  </div>
                  <div className="rounded-xl border wb-surface p-4">
                    <div className="text-xs wb-muted">Saved Outfits</div>
                    <div className="mt-1 text-xl font-semibold">{snapshot.analytics.totalOutfits}</div>
                  </div>
                  <div className="rounded-xl border wb-surface p-4">
                    <div className="text-xs wb-muted">Total Wears</div>
                    <div className="mt-1 text-xl font-semibold">{snapshot.analytics.totalWears}</div>
                  </div>
                  <div className="rounded-xl border wb-surface p-4">
                    <div className="text-xs wb-muted">Outfits This Week</div>
                    <div className="mt-1 text-xl font-semibold">
                      {snapshot.analytics.outfitsThisWeek}
                    </div>
                  </div>
                </div>
                {snapshot.analytics.insights.length > 0 ? (
                  <div className="rounded-xl border wb-surface p-4">
                    <h3 className="text-sm font-semibold">Wardrowbe Insights</h3>
                    <ul className="mt-2 list-disc space-y-1 pl-4 text-xs wb-muted">
                      {snapshot.analytics.insights.map((line, i) => (
                        <li key={i}>{line}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </>
            ) : (
              <p className="py-10 text-center text-xs wb-muted">
                No analytics payload returned by your Wardrowbe server.
              </p>
            )}
          </div>
        ) : null}
      </main>
    </div>
  );
}
