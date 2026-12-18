import { useMemo, useState } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
} from 'lucide-react';
import { getTodayIsoDate } from '@/domain/analytics';
import type { SavedOutfit, WardrobeItem, WearLogEntry } from '@/domain/types';
import {
  FEATURED_OCCASIONS,
  colorSwatch,
  formatSlug,
  type OccasionValue,
} from '@/domain/vocabulary';

interface WearCalendarViewProps {
  items: readonly WardrobeItem[];
  outfits: readonly SavedOutfit[];
  wearLogs: readonly WearLogEntry[];
  onAddLog: (entry: Omit<WearLogEntry, 'id'>) => void;
  onDeleteLog: (logId: string) => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export function WearCalendarView({
  items,
  outfits,
  wearLogs,
  onAddLog,
  onDeleteLog,
}: WearCalendarViewProps) {
  const today = getTodayIsoDate();
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState(today);
  const [selectedOutfitId, setSelectedOutfitId] = useState('');
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const [occasion, setOccasion] = useState<OccasionValue>('casual');
  const [note, setNote] = useState('');

  const itemById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);

  const logsByDate = useMemo(() => {
    const map = new Map<string, WearLogEntry[]>();
    for (const entry of wearLogs) {
      const existing = map.get(entry.date) ?? [];
      existing.push(entry);
      map.set(entry.date, existing);
    }
    return map;
  }, [wearLogs]);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const monthLabel = cursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const firstDayOfWeek = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const calendarCells = useMemo(() => {
    const cells: Array<string | null> = [];
    for (let i = 0; i < firstDayOfWeek; i += 1) cells.push(null);
    for (let day = 1; day <= daysInMonth; day += 1) {
      cells.push(`${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`);
    }
    return cells;
  }, [daysInMonth, firstDayOfWeek, month, year]);

  const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}-`;
  const monthLogCount = wearLogs.filter((entry) => entry.date.startsWith(monthPrefix)).length;
  const selectedLogs = logsByDate.get(selectedDate) ?? [];

  const handleChooseOutfit = (outfitId: string) => {
    setSelectedOutfitId(outfitId);
    const match = outfits.find((o) => o.id === outfitId);
    if (match) {
      setSelectedItemIds([...match.itemIds]);
      setOccasion(match.occasion);
    }
  };

  const toggleItem = (itemId: string) => {
    setSelectedOutfitId('');
    setSelectedItemIds((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId],
    );
  };

  const handleLogSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (selectedItemIds.length === 0) return;
    const outfit = outfits.find((o) => o.id === selectedOutfitId);
    onAddLog({
      date: selectedDate,
      outfitId: outfit?.id,
      outfitName: outfit?.name,
      itemIds: selectedItemIds,
      occasion,
      note: note.trim() || undefined,
    });
    setSelectedOutfitId('');
    setSelectedItemIds([]);
    setNote('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-editorial text-2xl font-semibold tracking-tight">Wear Log Calendar</h1>
          <p className="text-sm wb-muted">
            {monthLogCount} {monthLogCount === 1 ? 'entry' : 'entries'} logged in {monthLabel}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => setCursor(new Date(year, month - 1, 1))}
            className="rounded-lg border wb-surface p-2 hover:wb-surface-alt cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-36 text-center text-sm font-semibold">{monthLabel}</span>
          <button
            type="button"
            aria-label="Next month"
            onClick={() => setCursor(new Date(year, month + 1, 1))}
            className="rounded-lg border wb-surface p-2 hover:wb-surface-alt cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        {/* Month Grid */}
        <div className="rounded-xl border wb-surface p-4">
          <div className="grid grid-cols-7 gap-1 pb-2 text-center text-[11px] font-semibold uppercase tracking-wide wb-muted">
            {WEEKDAYS.map((day) => (
              <div key={day}>{day}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {calendarCells.map((dateStr, idx) => {
              if (!dateStr) {
                return <div key={`empty-${idx}`} className="h-20 rounded-lg" />;
              }
              const dayNum = Number(dateStr.slice(-2));
              const entries = logsByDate.get(dateStr) ?? [];
              const isSelected = dateStr === selectedDate;
              const isToday = dateStr === today;
              const paletteColors = [...new Set(
                entries.flatMap((entry) =>
                  entry.itemIds
                    .map((id) => itemById.get(id)?.primaryColor)
                    .filter((color): color is WardrobeItem['primaryColor'] => Boolean(color)),
                ),
              )].slice(0, 4);

              return (
                <button
                  key={dateStr}
                  type="button"
                  onClick={() => setSelectedDate(dateStr)}
                  className={`flex h-20 flex-col justify-between rounded-lg border p-2 text-left transition-all cursor-pointer ${
                    isSelected
                      ? 'border-[var(--wb-ink)] ring-1 ring-[var(--wb-ink)] wb-surface-alt'
                      : 'wb-surface hover:wb-surface-alt'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-xs font-semibold tabular-nums ${
                        isToday ? 'rounded-full wb-btn-primary px-1.5 py-0.5 text-[10px]' : ''
                      }`}
                    >
                      {dayNum}
                    </span>
                    {entries.length > 0 && (
                      <span className="text-[10px] font-medium wb-muted">
                        {entries.reduce((sum, e) => sum + e.itemIds.length, 0)} pcs
                      </span>
                    )}
                  </div>

                  {paletteColors.length > 0 ? (
                    <div className="flex items-center gap-1">
                      {paletteColors.map((color) => (
                        <span
                          key={color}
                          className="h-2.5 w-2.5 rounded-full border"
                          style={{ backgroundColor: colorSwatch(color) }}
                        />
                      ))}
                    </div>
                  ) : (
                    <span className="text-[10px] wb-muted opacity-40">—</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Day Inspector + Logger */}
        <div className="space-y-4">
          <div className="rounded-xl border wb-surface p-4 space-y-3">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 wb-muted" />
              <h2 className="font-editorial text-lg font-semibold">{selectedDate}</h2>
            </div>

            {selectedLogs.length === 0 ? (
              <p className="text-xs wb-muted">No wears logged on this date yet.</p>
            ) : (
              <div className="space-y-2.5">
                {selectedLogs.map((entry) => (
                  <div key={entry.id} className="rounded-lg wb-surface-alt p-3 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold">
                          {entry.outfitName || 'Daily Pieces'}
                        </p>
                        {entry.occasion && (
                          <p className="text-[11px] wb-muted">{formatSlug(entry.occasion)}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        aria-label="Remove wear log entry"
                        onClick={() => onDeleteLog(entry.id)}
                        className="rounded p-1 wb-muted hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {entry.itemIds.map((id) => {
                        const garment = itemById.get(id);
                        if (!garment) return null;
                        return (
                          <span
                            key={id}
                            className="inline-flex items-center gap-1 rounded-full border wb-surface px-2 py-0.5 text-[11px]"
                          >
                            <span
                              className="h-2 w-2 rounded-full border"
                              style={{ backgroundColor: colorSwatch(garment.primaryColor) }}
                            />
                            {garment.name}
                          </span>
                        );
                      })}
                    </div>
                    {entry.note && <p className="text-xs wb-muted">{entry.note}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Log Wears Form */}
          <form onSubmit={handleLogSubmit} className="rounded-xl border wb-surface p-4 space-y-3">
            <h3 className="text-sm font-semibold">Log What You Wore ({selectedDate})</h3>

            <div>
              <label className="mb-1 block text-xs wb-muted">Quick-pick Saved Outfit</label>
              <select
                value={selectedOutfitId}
                onChange={(e) => handleChooseOutfit(e.target.value)}
                className="w-full rounded-lg border wb-surface px-2.5 py-1.5 text-sm"
              >
                <option value="">Or pick individual pieces below...</option>
                {outfits.map((outfit) => (
                  <option key={outfit.id} value={outfit.id}>
                    {outfit.name} ({outfit.itemIds.length} pcs)
                  </option>
                ))}
              </select>
            </div>

            <div className="max-h-36 overflow-y-auto wb-scrollbar space-y-1 rounded-lg border p-2">
              {items
                .filter((item) => !item.archived)
                .map((item) => {
                  const checked = selectedItemIds.includes(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => toggleItem(item.id)}
                      className={`flex w-full items-center gap-2 rounded-md px-2 py-1 text-left text-xs cursor-pointer ${
                        checked ? 'wb-btn-primary' : 'hover:wb-surface-alt'
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full border"
                        style={{ backgroundColor: colorSwatch(item.primaryColor) }}
                      />
                      <span className="truncate">{item.name}</span>
                    </button>
                  );
                })}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                aria-label="Occasion"
                value={occasion}
                onChange={(e) => setOccasion(e.target.value as OccasionValue)}
                className="rounded-lg border wb-surface px-2.5 py-1.5 text-xs"
              >
                {FEATURED_OCCASIONS.map((occ) => (
                  <option key={occ} value={occ}>
                    {formatSlug(occ)}
                  </option>
                ))}
              </select>
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Note (optional)"
                className="rounded-lg border wb-surface px-2.5 py-1.5 text-xs"
              />
            </div>

            <button
              type="submit"
              disabled={selectedItemIds.length === 0}
              className="wb-btn-primary inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium disabled:opacity-40 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Record Wear ({selectedItemIds.length} {selectedItemIds.length === 1 ? 'item' : 'items'})
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
