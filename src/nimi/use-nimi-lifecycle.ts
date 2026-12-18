import { useEffect } from 'react';
import { getNimiShell, type NimiShellEvents } from '@nimiplatform/app-shell';

/**
 * Passively observes <nimi-shell> scope transitions without ever prompting login or
 * mutating App chrome.
 *
 * Strict ownership rule:
 * - On transient disconnect (nimi:scope-change with scope === null), NEVER wipe
 *   wardrobe items, outfits, wear logs, or user stylist prompts.
 * - ONLY abort active in-flight AI streams cleanly.
 */
export function useNimiLifecycle(onAbortActiveStream: () => void): void {
  useEffect(() => {
    const shell = getNimiShell();
    if (!shell) return;

    const handleScopeChange = (event: NimiShellEvents['nimi:scope-change']) => {
      if (!event.detail.scope) {
        onAbortActiveStream();
      }
    };

    const handleDisconnected = () => {
      onAbortActiveStream();
    };

    const handleRevoked = () => {
      onAbortActiveStream();
    };

    shell.addEventListener('nimi:scope-change', handleScopeChange);
    shell.addEventListener('nimi:disconnected', handleDisconnected);
    shell.addEventListener('nimi:revoked', handleRevoked);

    return () => {
      shell.removeEventListener('nimi:scope-change', handleScopeChange);
      shell.removeEventListener('nimi:disconnected', handleDisconnected);
      shell.removeEventListener('nimi:revoked', handleRevoked);
    };
  }, [onAbortActiveStream]);
}
