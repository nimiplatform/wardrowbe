import { useEffect, useRef, useState } from 'react';
import { Download, RotateCcw, Upload, X } from 'lucide-react';
import { getTodayIsoDate } from '@/domain/analytics';
import type { WardrobeState } from '@/domain/types';
import { parseWardrobeBackup, serializeWardrobeBackup } from '@/store/wardrobe-store';

interface BackupModalProps {
  state: WardrobeState;
  onImport: (nextState: WardrobeState) => void;
  onResetStarter: () => void;
  onClose: () => void;
}

export function BackupModal({
  state,
  onImport,
  onResetStarter,
  onClose,
}: BackupModalProps) {
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleExport = () => {
    const json = serializeWardrobeBackup(state);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `wardrowbe-backup-${getTodayIsoDate()}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    setErrorMessage(null);
    setStatusMessage('Exported wardrobe JSON backup.');
  };

  const handleImportFile = async (file: File | undefined) => {
    if (!file) return;
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const text = await file.text();
      const parsed = parseWardrobeBackup(JSON.parse(text));
      onImport(parsed);
      setStatusMessage(`Imported ${parsed.items.length} garments and ${parsed.outfits.length} outfits.`);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Invalid backup JSON file.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Local Backup and Transfer"
    >
      <div className="w-full max-w-md rounded-2xl border wb-surface p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-editorial text-xl font-semibold">Local Data &amp; Backup</h2>
            <p className="text-xs wb-muted">
              Your wardrobe lives privately in this browser. Export anytime as plain JSON.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close backup modal"
            className="rounded-lg p-1.5 wb-muted hover:wb-surface-alt cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="rounded-xl wb-surface-alt p-3.5 text-xs tabular-nums wb-muted flex justify-between">
          <span>{state.items.length} garments</span>
          <span>{state.outfits.length} outfits</span>
          <span>{state.capsules.length} capsules</span>
          <span>{state.wearLogs.length} wear logs</span>
        </div>

        <div className="space-y-2">
          <button
            type="button"
            onClick={handleExport}
            className="wb-btn-primary inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium cursor-pointer"
          >
            <Download className="h-4 w-4" />
            Export Wardrobe JSON
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => void handleImportFile(e.target.files?.[0])}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg border wb-surface px-4 py-2.5 text-sm font-medium hover:wb-surface-alt cursor-pointer"
          >
            <Upload className="h-4 w-4" />
            Import Wardrobe JSON
          </button>

          <button
            type="button"
            onClick={() => {
              onResetStarter();
              setErrorMessage(null);
              setStatusMessage('Restored curated starter wardrobe.');
            }}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg border wb-surface px-4 py-2 text-xs font-medium wb-muted hover:text-[var(--wb-ink)] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Restore Starter Wardrobe
          </button>
        </div>

        {statusMessage && (
          <p className="rounded-lg bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
            {statusMessage}
          </p>
        )}
        {errorMessage && (
          <p className="rounded-lg bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
            {errorMessage}
          </p>
        )}
      </div>
    </div>
  );
}
