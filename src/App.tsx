import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  Download,
  Moon,
  Shirt,
  Sparkles,
  Sun,
} from 'lucide-react';
import { computeWardrobeAnalytics } from '@/domain/analytics';
import { createStarterWardrobeState } from '@/domain/starter-data';
import type { WardrobeItem, WardrobeState, WearLogEntry } from '@/domain/types';
import type { OccasionValue, SeasonValue } from '@/domain/vocabulary';
import type {
  ParsedCapsuleProposal,
  ParsedOutfitProposal,
  StylistMode,
} from '@/nimi/stylist-service';
import { useNimiLifecycle } from '@/nimi/use-nimi-lifecycle';
import { deleteGarmentPhoto, loadAllGarmentPhotos } from '@/store/photo-db';
import {
  addItemToState,
  addManualWearLogInState,
  deleteCapsuleFromState,
  deleteItemFromState,
  deleteOutfitFromState,
  deleteWearLogFromState,
  loadWardrobeState,
  logItemWearInState,
  markItemWashedInState,
  saveCapsuleToState,
  saveOutfitToState,
  saveWardrobeState,
  toggleCapsulePackedInState,
  toggleFavoriteInState,
  updateItemInState,
  wearOutfitInState,
} from '@/store/wardrobe-store';
import { AnalyticsView } from '@/components/AnalyticsView';
import { BackupModal } from '@/components/BackupModal';
import { ItemModal } from '@/components/ItemModal';
import { LookbookView } from '@/components/LookbookView';
import { StylistDrawer } from '@/components/StylistDrawer';
import { WardrobeGrid } from '@/components/WardrobeGrid';
import { WearCalendarView } from '@/components/WearCalendarView';

type AppTab = 'wardrobe' | 'lookbook' | 'calendar' | 'analytics';

const THEME_STORAGE_KEY = 'wardrowbe.theme.v1';

function resolveInitialDark(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'dark') return true;
    if (stored === 'light') return false;
  } catch {
    // ignore
  }
  return typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-color-scheme: dark)').matches
    : false;
}

function WardrowbeBrandMark() {
  return (
    <svg viewBox="0 0 100 100" className="h-7 w-7 shrink-0" aria-hidden="true">
      <rect x="8" y="8" width="84" height="84" rx="18" className="fill-[#1a1a1a] dark:fill-[#f4f3ef]" />
      <circle cx="35" cy="50" r="9" className="fill-[#fafafa] dark:fill-[#111110]" />
      <circle cx="65" cy="28" r="9" className="fill-[#fafafa] dark:fill-[#111110]" />
      <circle cx="65" cy="50" r="9" className="fill-[#fafafa] dark:fill-[#111110]" />
      <circle cx="65" cy="72" r="9" className="fill-[#fafafa] dark:fill-[#111110]" />
    </svg>
  );
}

export function App() {
  const [state, setState] = useState<WardrobeState>(() => loadWardrobeState());
  const [activeTab, setActiveTab] = useState<AppTab>('wardrobe');
  const [dark, setDark] = useState<boolean>(resolveInitialDark);
  const [photos, setPhotos] = useState<Record<string, string>>({});

  // Modals & drawers
  const [itemModalState, setItemModalState] = useState<{ open: boolean; item: WardrobeItem | null }>({
    open: false,
    item: null,
  });
  const [backupOpen, setBackupOpen] = useState(false);
  const [stylistOpen, setStylistOpen] = useState(false);
  const [stylistMode, setStylistMode] = useState<StylistMode>('outfit');
  const [stylistPrompt, setStylistPrompt] = useState('Rainy 14°C client coffee meeting');
  const [highlightedOutfitId, setHighlightedOutfitId] = useState<string | null>(null);

  const activeAiAbortRef = useRef<AbortController | null>(null);

  const abortActiveAiStream = useCallback(() => {
    activeAiAbortRef.current?.abort();
    activeAiAbortRef.current = null;
  }, []);

  // Passive Nimi lifecycle observer: ONLY cancels in-flight AI streams on disconnect.
  // Never wipes wardrobe state, outfits, wear logs, or prompts.
  useNimiLifecycle(abortActiveAiStream);

  useEffect(() => {
    saveWardrobeState(state);
  }, [state]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, dark ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [dark]);

  useEffect(() => {
    const photoIds = state.items
      .map((item) => item.photoId)
      .filter((id): id is string => Boolean(id));
    if (photoIds.length === 0) return;
    let cancelled = false;
    void loadAllGarmentPhotos(photoIds).then((loaded) => {
      if (!cancelled) {
        setPhotos((prev) => ({ ...prev, ...loaded }));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [state.items]);

  const analytics = useMemo(() => computeWardrobeAnalytics(state), [state]);

  const handleSaveItem = (
    payload: Omit<WardrobeItem, 'id' | 'wearCount' | 'wearsSinceWash' | 'createdAt'> & {
      id?: string;
      wearCount?: number;
      wearsSinceWash?: number;
    },
    photoUpdate?: { photoId: string; dataUrl: string } | { removePhoto: true },
  ) => {
    if (photoUpdate && 'photoId' in photoUpdate) {
      setPhotos((prev) => ({ ...prev, [photoUpdate.photoId]: photoUpdate.dataUrl }));
    } else if (photoUpdate && 'removePhoto' in photoUpdate && itemModalState.item?.photoId) {
      const oldPhotoId = itemModalState.item.photoId;
      void deleteGarmentPhoto(oldPhotoId);
      setPhotos((prev) => {
        const next = { ...prev };
        delete next[oldPhotoId];
        return next;
      });
    }

    if (payload.id) {
      const targetId = payload.id;
      setState((prev) => updateItemInState(prev, targetId, payload));
    } else {
      setState((prev) => addItemToState(prev, payload));
    }
  };

  const handleDeleteItem = (itemId: string) => {
    const target = state.items.find((item) => item.id === itemId);
    if (target?.photoId) {
      void deleteGarmentPhoto(target.photoId);
    }
    setState((prev) => deleteItemFromState(prev, itemId));
  };

  const handleApplyStylistOutfit = (proposal: ParsedOutfitProposal) => {
    let createdId: string | null = null;
    setState((prev) => {
      const result = saveOutfitToState(prev, {
        name: proposal.name,
        occasion: proposal.occasion,
        season: proposal.season,
        weatherNote: proposal.weatherNote,
        itemIds: proposal.itemIds,
        notes: proposal.notes,
        source: 'ai-stylist',
      });
      createdId = result.outfit.id;
      return result.state;
    });
    if (createdId) {
      setHighlightedOutfitId(createdId);
    }
    setActiveTab('lookbook');
  };

  const handleApplyStylistCapsule = (proposal: ParsedCapsuleProposal) => {
    setState((prev) => {
      const result = saveCapsuleToState(prev, {
        name: proposal.name,
        destination: proposal.destination,
        days: proposal.days,
        climate: proposal.climate,
        itemIds: proposal.itemIds,
        outfitIdeas: proposal.outfitIdeas,
        notes: proposal.notes,
        source: 'ai-stylist',
      });
      return result.state;
    });
    setActiveTab('lookbook');
  };

  const handleOpenStylist = (mode: StylistMode = 'outfit', customPrompt?: string) => {
    setStylistMode(mode);
    if (customPrompt) {
      setStylistPrompt(customPrompt);
    } else if (mode === 'capsule' && stylistPrompt === 'Rainy 14°C client coffee meeting') {
      setStylistPrompt('4-day Tokyo autumn work & dinner trip, 13–19°C, carry-on only');
    } else if (mode === 'cpw-audit') {
      setStylistPrompt('Audit my highest cost-per-wear pieces and style a wearable rescue outfit for this week');
    }
    setStylistOpen(true);
  };

  const navItems: ReadonlyArray<{ id: AppTab; label: string; icon: typeof Shirt }> = [
    { id: 'wardrobe', label: 'Wardrobe', icon: Shirt },
    { id: 'lookbook', label: 'Lookbook', icon: BookOpen },
    { id: 'calendar', label: 'Wear Log', icon: CalendarDays },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  ];

  const inspectedItemLive = itemModalState.item
    ? state.items.find((i) => i.id === itemModalState.item?.id) ?? itemModalState.item
    : null;

  return (
    <div className="min-h-screen flex flex-col">
      {/* Clean Editorial Header — Zero intrusive Nimi chrome */}
      <header className="sticky top-0 z-30 border-b wb-surface/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <WardrowbeBrandMark />
            <div className="leading-none">
              <span className="font-editorial text-lg font-semibold tracking-tight">wardrowbe</span>
              <span className="hidden text-[11px] wb-muted sm:block">Digital Closet &amp; CPW</span>
            </div>
          </div>

          <nav aria-label="Primary navigation" className="hidden items-center gap-1 md:flex">
            {navItems.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  data-testid={`nav-tab-${tab.id}`}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
                    active ? 'wb-btn-primary' : 'wb-muted hover:wb-surface-alt hover:text-[var(--wb-ink)]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {tab.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleOpenStylist('outfit')}
              data-testid="nimi-wardrobe-ai-btn"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--wb-ink)]/20 wb-surface-alt px-3 py-1.5 text-sm font-medium transition-colors hover:border-[var(--wb-ink)] cursor-pointer"
            >
              <Sparkles className="h-4 w-4 text-[var(--wb-warm)]" />
              <span>AI Stylist</span>
            </button>

            <button
              type="button"
              onClick={() => setBackupOpen(true)}
              aria-label="Export or import local wardrobe backup"
              title="Backup JSON"
              className="rounded-lg border wb-surface p-2 wb-muted hover:text-[var(--wb-ink)] cursor-pointer"
            >
              <Download className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setDark((d) => !d)}
              aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
              title={dark ? 'Light theme' : 'Dark theme'}
              className="rounded-lg border wb-surface p-2 wb-muted hover:text-[var(--wb-ink)] cursor-pointer"
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile navigation row */}
        <nav aria-label="Mobile navigation" className="grid grid-cols-4 border-t px-2 py-1.5 md:hidden">
          {navItems.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex flex-col items-center gap-0.5 rounded-md py-1 text-[11px] font-medium cursor-pointer ${
                  active ? 'text-[var(--wb-ink)] font-semibold' : 'wb-muted'
                }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Workspace */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
        {activeTab === 'wardrobe' && (
          <WardrobeGrid
            items={state.items}
            currency={state.currency}
            photos={photos}
            onAddItem={() => setItemModalState({ open: true, item: null })}
            onInspectItem={(item) => setItemModalState({ open: true, item })}
            onLogWear={(itemId) => setState((prev) => logItemWearInState(prev, itemId))}
            onToggleFavorite={(itemId) => setState((prev) => toggleFavoriteInState(prev, itemId))}
            onMarkWashed={(itemId) => setState((prev) => markItemWashedInState(prev, itemId))}
          />
        )}

        {activeTab === 'lookbook' && (
          <LookbookView
            items={state.items}
            outfits={state.outfits}
            capsules={state.capsules}
            currency={state.currency}
            photos={photos}
            highlightedOutfitId={highlightedOutfitId}
            onWearOutfit={(outfitId) => setState((prev) => wearOutfitInState(prev, outfitId))}
            onCreateOutfit={(input: {
              name: string;
              occasion: OccasionValue;
              season: SeasonValue;
              weatherNote?: string;
              itemIds: string[];
              notes?: string;
            }) =>
              setState((prev) => saveOutfitToState(prev, { ...input, source: 'manual' }).state)
            }
            onDeleteOutfit={(outfitId) => setState((prev) => deleteOutfitFromState(prev, outfitId))}
            onToggleCapsulePacked={(capsuleId, itemId) =>
              setState((prev) => toggleCapsulePackedInState(prev, capsuleId, itemId))
            }
            onDeleteCapsule={(capsuleId) => setState((prev) => deleteCapsuleFromState(prev, capsuleId))}
            onOpenStylist={(mode) => handleOpenStylist(mode)}
          />
        )}

        {activeTab === 'calendar' && (
          <WearCalendarView
            items={state.items}
            outfits={state.outfits}
            wearLogs={state.wearLogs}
            onAddLog={(entry: Omit<WearLogEntry, 'id'>) =>
              setState((prev) => addManualWearLogInState(prev, entry))
            }
            onDeleteLog={(logId) => setState((prev) => deleteWearLogFromState(prev, logId))}
          />
        )}

        {activeTab === 'analytics' && (
          <AnalyticsView
            analytics={analytics}
            currency={state.currency}
            onInspectItem={(item) => setItemModalState({ open: true, item })}
            onLaunchCpwAudit={(customPrompt) => handleOpenStylist('cpw-audit', customPrompt)}
          />
        )}
      </main>

      {/* Modals & AI Stylist Drawer */}
      {itemModalState.open && (
        <ItemModal
          item={inspectedItemLive}
          currency={state.currency}
          initialPhotoUrl={inspectedItemLive?.photoId ? photos[inspectedItemLive.photoId] : undefined}
          relatedOutfits={
            inspectedItemLive
              ? state.outfits.filter((outfit) => outfit.itemIds.includes(inspectedItemLive.id))
              : []
          }
          onClose={() => setItemModalState({ open: false, item: null })}
          onSave={handleSaveItem}
          onDelete={handleDeleteItem}
          onLogWear={(itemId) => setState((prev) => logItemWearInState(prev, itemId))}
          onMarkWashed={(itemId) => setState((prev) => markItemWashedInState(prev, itemId))}
        />
      )}

      {backupOpen && (
        <BackupModal
          state={state}
          onImport={(nextState) => setState(nextState)}
          onResetStarter={() => setState(createStarterWardrobeState())}
          onClose={() => setBackupOpen(false)}
        />
      )}

      <StylistDrawer
        open={stylistOpen}
        mode={stylistMode}
        prompt={stylistPrompt}
        items={state.items}
        currency={state.currency}
        photos={photos}
        activeAbortRef={activeAiAbortRef}
        onModeChange={setStylistMode}
        onPromptChange={setStylistPrompt}
        onClose={() => setStylistOpen(false)}
        onApplyOutfit={handleApplyStylistOutfit}
        onApplyCapsule={handleApplyStylistCapsule}
      />
    </div>
  );
}

export default App;
