import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Droplets,
  Heart,
  Trash2,
  X,
} from 'lucide-react';
import {
  calculateExactCpw,
  effectiveWashInterval,
  formatCurrency,
  itemNeedsWash,
} from '@/domain/analytics';
import type { SavedOutfit, WardrobeItem } from '@/domain/types';
import {
  CLOTHING_COLORS,
  CLOTHING_SUBTYPES,
  CLOTHING_TYPE_VALUES,
  FIT_VALUES,
  FORMALITY_VALUES,
  MATERIAL_VALUES,
  PATTERN_VALUES,
  SEASON_VALUES,
  formatSlug,
  type ClothingColorValue,
  type ClothingTypeValue,
  type FitValue,
  type FormalityValue,
  type MaterialValue,
  type PatternValue,
  type SeasonValue,
} from '@/domain/vocabulary';
import { createId } from '@/store/wardrobe-store';
import { readAndCompressLocalPhoto, saveGarmentPhoto } from '@/store/photo-db';
import { GarmentIllustration } from './GarmentIllustration';

interface ItemModalProps {
  item: WardrobeItem | null; // null = create mode
  currency: string;
  initialPhotoUrl?: string;
  relatedOutfits?: readonly SavedOutfit[];
  onClose: () => void;
  onSave: (
    payload: Omit<WardrobeItem, 'id' | 'wearCount' | 'wearsSinceWash' | 'createdAt'> & {
      id?: string;
      wearCount?: number;
      wearsSinceWash?: number;
    },
    photoUpdate?: { photoId: string; dataUrl: string } | { removePhoto: true },
  ) => void;
  onDelete?: (itemId: string) => void;
  onLogWear?: (itemId: string) => void;
  onMarkWashed?: (itemId: string) => void;
}

export function ItemModal({
  item,
  currency,
  initialPhotoUrl,
  relatedOutfits = [],
  onClose,
  onSave,
  onDelete,
  onLogWear,
  onMarkWashed,
}: ItemModalProps) {
  const isEditing = item !== null;
  const [name, setName] = useState(item?.name ?? '');
  const [type, setType] = useState<ClothingTypeValue>(item?.type ?? 'shirt');
  const [subtype, setSubtype] = useState(item?.subtype ?? '');
  const [brand, setBrand] = useState(item?.brand ?? '');
  const [primaryColor, setPrimaryColor] = useState<ClothingColorValue>(item?.primaryColor ?? 'navy');
  const [secondaryColor, setSecondaryColor] = useState<ClothingColorValue | ''>(
    item?.colors.find((c) => c !== item.primaryColor) ?? '',
  );
  const [material, setMaterial] = useState<MaterialValue>(item?.material ?? 'cotton');
  const [pattern, setPattern] = useState<PatternValue>(item?.pattern ?? 'solid');
  const [formality, setFormality] = useState<FormalityValue>(item?.formality ?? 'smart-casual');
  const [fit, setFit] = useState<FitValue>(item?.fit ?? 'regular');
  const [seasons, setSeasons] = useState<SeasonValue[]>(item?.seasons ?? ['spring', 'fall']);
  const [purchasePrice, setPurchasePrice] = useState(
    item?.purchasePrice !== undefined ? String(item.purchasePrice) : '',
  );
  const [purchaseDate, setPurchaseDate] = useState(item?.purchaseDate ?? '');
  const [washInterval, setWashInterval] = useState(
    item?.washInterval !== undefined ? String(item.washInterval) : '',
  );
  const [favorite, setFavorite] = useState(item?.favorite ?? false);
  const [notes, setNotes] = useState(item?.notes ?? '');
  const [photoPreview, setPhotoPreview] = useState<string | null>(initialPhotoUrl ?? null);
  const [pendingPhoto, setPendingPhoto] = useState<{ photoId: string; dataUrl: string } | { removePhoto: true } | undefined>(
    undefined,
  );
  const [photoError, setPhotoError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const toggleSeason = (target: SeasonValue) => {
    setSeasons((prev) => {
      if (prev.includes(target)) {
        const next = prev.filter((s) => s !== target);
        return next.length > 0 ? next : [target];
      }
      if (target === 'all-season') return ['all-season'];
      return [...prev.filter((s) => s !== 'all-season'), target];
    });
  };

  const handlePhotoChange = async (file: File | undefined) => {
    if (!file) return;
    setPhotoError(null);
    try {
      const dataUrl = await readAndCompressLocalPhoto(file);
      const photoId = item?.photoId ?? createId('photo');
      await saveGarmentPhoto(photoId, dataUrl);
      setPhotoPreview(dataUrl);
      setPendingPhoto({ photoId, dataUrl });
    } catch (error) {
      setPhotoError(error instanceof Error ? error.message : 'Unable to load image.');
    }
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmedName = name.trim() || `${formatSlug(primaryColor)} ${formatSlug(type)}`;
    const colors: ClothingColorValue[] = secondaryColor && secondaryColor !== primaryColor
      ? [primaryColor, secondaryColor]
      : [primaryColor];
    const parsedPrice = purchasePrice.trim() ? Number(purchasePrice) : undefined;
    const parsedWash = washInterval.trim() ? Number(washInterval) : undefined;

    const photoId =
      pendingPhoto && 'photoId' in pendingPhoto
        ? pendingPhoto.photoId
        : pendingPhoto && 'removePhoto' in pendingPhoto
          ? undefined
          : item?.photoId;

    onSave(
      {
        id: item?.id,
        name: trimmedName,
        type,
        subtype: subtype.trim() || undefined,
        brand: brand.trim() || undefined,
        primaryColor,
        colors,
        material,
        pattern,
        formality,
        fit,
        seasons,
        styles: item?.styles ?? ['classic'],
        purchasePrice: parsedPrice !== undefined && Number.isFinite(parsedPrice) && parsedPrice >= 0 ? parsedPrice : undefined,
        purchaseDate: purchaseDate.trim() || undefined,
        washInterval: parsedWash !== undefined && Number.isFinite(parsedWash) && parsedWash >= 0 ? Math.floor(parsedWash) : undefined,
        favorite,
        notes: notes.trim() || undefined,
        photoId,
      },
      pendingPhoto,
    );
    onClose();
  };

  const subtypeSuggestions = CLOTHING_SUBTYPES[type] ?? [];
  const previewColors: ClothingColorValue[] = secondaryColor ? [primaryColor, secondaryColor] : [primaryColor];
  const exactCpw = item ? calculateExactCpw(item) : null;
  const washDue = item ? itemNeedsWash(item) : false;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? `Edit ${item.name}` : 'Add garment'}
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border wb-surface shadow-2xl">
        <div className="flex items-center justify-between border-b px-5 py-4">
          <div>
            <h2 className="font-editorial text-xl font-semibold">
              {isEditing ? item.name : 'Add Garment to Wardrobe'}
            </h2>
            <p className="text-xs wb-muted">
              {isEditing
                ? `${item.wearCount} wears · ${exactCpw !== null ? `${formatCurrency(exactCpw, currency)}/wear` : 'CPW pending wear'}`
                : 'Saved locally in your browser. Optional photo stays on this device.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close garment modal"
            className="rounded-lg p-1.5 wb-muted hover:wb-surface-alt cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto wb-scrollbar p-5 space-y-5">
          {/* Preview & quick status */}
          <div className="grid gap-4 sm:grid-cols-[170px_1fr]">
            <div className="space-y-2">
              <GarmentIllustration
                item={{
                  name: name || formatSlug(type),
                  type,
                  primaryColor,
                  colors: previewColors,
                  pattern,
                }}
                photoDataUrl={photoPreview}
                size="lg"
                className="h-40"
              />
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => void handlePhotoChange(e.target.files?.[0])}
              />
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-md border wb-surface px-2 py-1.5 text-xs font-medium hover:wb-surface-alt cursor-pointer"
                >
                  <Camera className="h-3.5 w-3.5" />
                  {photoPreview ? 'Replace Photo' : 'Local Photo'}
                </button>
                {photoPreview && (
                  <button
                    type="button"
                    onClick={() => {
                      setPhotoPreview(null);
                      setPendingPhoto({ removePhoto: true });
                    }}
                    className="rounded-md border wb-surface px-2 py-1.5 text-xs wb-muted hover:text-rose-600 cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
              {photoError && <p className="text-[11px] text-rose-600">{photoError}</p>}
            </div>

            <div className="space-y-3">
              {isEditing && (
                <div className="flex flex-wrap items-center gap-2 rounded-lg wb-surface-alt p-2.5 text-xs">
                  {onLogWear && (
                    <button
                      type="button"
                      onClick={() => onLogWear(item.id)}
                      className="wb-btn-primary rounded-md px-2.5 py-1 font-medium cursor-pointer"
                    >
                      +1 Wear Today
                    </button>
                  )}
                  {onMarkWashed && effectiveWashInterval(item) > 0 && (
                    <button
                      type="button"
                      onClick={() => onMarkWashed(item.id)}
                      className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 font-medium cursor-pointer ${
                        washDue
                          ? 'border-sky-500 bg-sky-600 text-white'
                          : 'wb-surface'
                      }`}
                    >
                      <Droplets className="h-3.5 w-3.5" />
                      {washDue
                        ? `Needs Wash (${item.wearsSinceWash}/${effectiveWashInterval(item)})`
                        : `Washed (${item.wearsSinceWash}/${effectiveWashInterval(item)} wears)`}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setFavorite((f) => !f)}
                    className="inline-flex items-center gap-1 rounded-md border wb-surface px-2.5 py-1 font-medium cursor-pointer"
                  >
                    <Heart className={`h-3.5 w-3.5 ${favorite ? 'fill-rose-500 text-rose-500' : 'wb-muted'}`} />
                    {favorite ? 'Favorited' : 'Favorite'}
                  </button>
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium wb-muted" htmlFor="item-name-input">
                  Garment Name
                </label>
                <input
                  id="item-name-input"
                  data-testid="item-name-input"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Merino Crewneck Sweater"
                  className="w-full rounded-lg border wb-surface px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-stone-400/50"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium wb-muted" htmlFor="item-type-select">
                    Type
                  </label>
                  <select
                    id="item-type-select"
                    value={type}
                    onChange={(e) => {
                      setType(e.target.value as ClothingTypeValue);
                      setSubtype('');
                    }}
                    className="w-full rounded-lg border wb-surface px-2.5 py-2 text-sm"
                  >
                    {CLOTHING_TYPE_VALUES.map((t) => (
                      <option key={t} value={t}>
                        {formatSlug(t)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium wb-muted" htmlFor="item-subtype-input">
                    Subtype
                  </label>
                  <input
                    id="item-subtype-input"
                    list="wardrowbe-subtypes"
                    value={subtype}
                    onChange={(e) => setSubtype(e.target.value)}
                    placeholder={subtypeSuggestions[0] ?? 'Optional'}
                    className="w-full rounded-lg border wb-surface px-2.5 py-2 text-sm"
                  />
                  <datalist id="wardrowbe-subtypes">
                    {subtypeSuggestions.map((sub) => (
                      <option key={sub} value={sub} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium wb-muted" htmlFor="item-brand-input">
                    Brand
                  </label>
                  <input
                    id="item-brand-input"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    placeholder="Optional"
                    className="w-full rounded-lg border wb-surface px-2.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium wb-muted" htmlFor="item-price-input">
                    Purchase Price ({currency})
                  </label>
                  <input
                    id="item-price-input"
                    data-testid="item-price-input"
                    type="number"
                    min="0"
                    step="0.01"
                    value={purchasePrice}
                    onChange={(e) => setPurchasePrice(e.target.value)}
                    placeholder="120"
                    className="w-full rounded-lg border wb-surface px-2.5 py-2 text-sm tabular-nums"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Primary Color Picker */}
          <div>
            <p className="mb-2 text-xs font-medium wb-muted">Primary Color</p>
            <div className="flex flex-wrap gap-2">
              {CLOTHING_COLORS.map((c) => {
                const selected = primaryColor === c.value;
                return (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => setPrimaryColor(c.value)}
                    title={c.label}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs cursor-pointer ${
                      selected ? 'border-[var(--wb-ink)] font-semibold ring-1 ring-[var(--wb-ink)]' : 'wb-surface wb-muted'
                    }`}
                  >
                    <span className="h-3 w-3 rounded-full border" style={{ backgroundColor: c.hex }} />
                    {c.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Fabric, pattern, formality, fit */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-medium wb-muted">Material</label>
              <select
                value={material}
                onChange={(e) => setMaterial(e.target.value as MaterialValue)}
                className="w-full rounded-lg border wb-surface px-2.5 py-1.5 text-sm"
              >
                {MATERIAL_VALUES.map((m) => (
                  <option key={m} value={m}>
                    {formatSlug(m)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium wb-muted">Pattern</label>
              <select
                value={pattern}
                onChange={(e) => setPattern(e.target.value as PatternValue)}
                className="w-full rounded-lg border wb-surface px-2.5 py-1.5 text-sm"
              >
                {PATTERN_VALUES.map((p) => (
                  <option key={p} value={p}>
                    {formatSlug(p)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium wb-muted">Formality</label>
              <select
                value={formality}
                onChange={(e) => setFormality(e.target.value as FormalityValue)}
                className="w-full rounded-lg border wb-surface px-2.5 py-1.5 text-sm"
              >
                {FORMALITY_VALUES.map((f) => (
                  <option key={f} value={f}>
                    {formatSlug(f)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium wb-muted">Fit</label>
              <select
                value={fit}
                onChange={(e) => setFit(e.target.value as FitValue)}
                className="w-full rounded-lg border wb-surface px-2.5 py-1.5 text-sm"
              >
                {FIT_VALUES.map((f) => (
                  <option key={f} value={f}>
                    {formatSlug(f)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Seasons + Secondary Color + Wash Interval */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <p className="mb-1.5 text-xs font-medium wb-muted">Seasons</p>
              <div className="flex flex-wrap gap-1.5">
                {SEASON_VALUES.map((s) => {
                  const active = seasons.includes(s);
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => toggleSeason(s)}
                      className={`rounded-full px-2.5 py-1 text-xs font-medium cursor-pointer ${
                        active ? 'wb-btn-primary' : 'wb-surface-alt wb-muted'
                      }`}
                    >
                      {formatSlug(s)}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium wb-muted">Accent Color</label>
                <select
                  value={secondaryColor}
                  onChange={(e) => setSecondaryColor(e.target.value as ClothingColorValue | '')}
                  className="w-full rounded-lg border wb-surface px-2.5 py-1.5 text-sm"
                >
                  <option value="">None</option>
                  {CLOTHING_COLORS.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium wb-muted">Wash Every (wears)</label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={washInterval}
                  onChange={(e) => setWashInterval(e.target.value)}
                  placeholder="Auto"
                  className="w-full rounded-lg border wb-surface px-2.5 py-1.5 text-sm tabular-nums"
                />
              </div>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium wb-muted">Purchase Date</label>
              <input
                type="date"
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                className="w-full rounded-lg border wb-surface px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium wb-muted">Styling Notes</label>
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Care notes, pairing ideas..."
                className="w-full rounded-lg border wb-surface px-2.5 py-1.5 text-sm"
              />
            </div>
          </div>

          {isEditing && relatedOutfits.length > 0 && (
            <div className="rounded-lg wb-surface-alt p-3">
              <p className="text-xs font-semibold uppercase tracking-wide wb-muted">
                Featured in {relatedOutfits.length} Saved {relatedOutfits.length === 1 ? 'Outfit' : 'Outfits'}
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {relatedOutfits.map((outfit) => (
                  <span key={outfit.id} className="rounded-md border wb-surface px-2 py-0.5 text-xs">
                    {outfit.name}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between border-t pt-4">
            {isEditing && onDelete ? (
              <button
                type="button"
                onClick={() => {
                  onDelete(item.id);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-500/10 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
                Delete Garment
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border wb-surface px-4 py-2 text-sm font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                data-testid="save-item-btn"
                className="wb-btn-primary rounded-lg px-4 py-2 text-sm font-medium cursor-pointer"
              >
                {isEditing ? 'Save Changes' : 'Add to Wardrobe'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
