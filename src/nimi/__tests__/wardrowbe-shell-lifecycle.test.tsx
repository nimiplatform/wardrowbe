import type { NimiAppSessionSnapshot, NimiShellElement } from '@nimiplatform/app-shell';
import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../App';
import type { WardrowbeHostBridge, WardrobeLiveSnapshot } from '../../wardrobe/types';
import {
  advanceAccountEpoch,
  createPassiveNimiLifecycleController,
  getAccountEpoch,
  setRequireRuntimeOverride,
} from '../runtime';
import { buildStylistMessages, streamStylistAdvice } from '../stylist';

function createMockShell(initial: NimiAppSessionSnapshot): {
  shell: NimiShellElement;
  emit: (next: NimiAppSessionSnapshot) => void;
} {
  const target = new EventTarget();
  let current = initial;
  Object.defineProperty(target, 'snapshot', {
    get: () => current,
    configurable: true,
  });
  return {
    shell: target as unknown as NimiShellElement,
    emit(next: NimiAppSessionSnapshot) {
      current = next;
      target.dispatchEvent(new Event('nimi:state-change'));
    },
  };
}

function makeSnapshot(partial: {
  revoked?: boolean;
  signedIn?: boolean;
  viewKey?: string | null;
  hasScope?: boolean;
}): NimiAppSessionSnapshot {
  const signedIn = partial.signedIn ?? true;
  const revoked = partial.revoked ?? false;
  const viewKey = partial.viewKey ?? (signedIn ? 'acct-wb-a' : null);
  const scope =
    partial.hasScope && !revoked && viewKey
      ? ({ signal: new AbortController().signal } as never)
      : null;

  return {
    revoked,
    identity: signedIn
      ? { status: 'signed-in', viewKey: viewKey ?? 'acct-wb-a' }
      : { status: 'signed-out' },
    view: viewKey && scope ? { viewKey, scope } : null,
    issue: revoked ? { reasonCode: 'APP_ACCESS_REVOKED' } : null,
  } as unknown as NimiAppSessionSnapshot;
}

afterEach(() => {
  setRequireRuntimeOverride(null);
  vi.restoreAllMocks();
});

describe('Wardrowbe App Shell 0.28.0 lifecycle & honest disconnected startup', () => {
  it('starts honestly disconnected with zero synthetic garments or outfits', async () => {
    const bridge: WardrowbeHostBridge = {
      getConnection: vi.fn().mockResolvedValue(null),
      getReconnectHint: vi.fn().mockResolvedValue(null),
      testConnection: vi.fn(),
      saveConnection: vi.fn(),
      disconnect: vi.fn().mockResolvedValue({ ok: true }),
    };

    render(<App hostBridge={bridge} />);
    await waitFor(() => {
      expect(screen.getByText(/Wardrowbe FastAPI v1 Connection/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Zero synthetic garments or sample outfits/i)).toBeInTheDocument();
  });

  it('preserves drafts on transient disconnect (view===null) and clears session on revocation/account switch', () => {
    const onCleared = vi.fn();
    const onTransient = vi.fn();
    const { shell, emit } = createMockShell(
      makeSnapshot({ signedIn: true, viewKey: 'acct-wb-a', hasScope: true }),
    );
    const epoch0 = getAccountEpoch();

    const controller = createPassiveNimiLifecycleController({
      shell,
      onAccountSessionCleared: onCleared,
      onTransientDisconnect: onTransient,
    });

    emit(makeSnapshot({ signedIn: true, viewKey: 'acct-wb-a', hasScope: false, revoked: false }));
    expect(onCleared).not.toHaveBeenCalled();
    expect(onTransient).toHaveBeenCalledTimes(1);
    expect(getAccountEpoch()).toBe(epoch0);

    emit(makeSnapshot({ signedIn: true, viewKey: 'acct-wb-b', hasScope: true }));
    expect(onCleared).toHaveBeenCalledWith('account-switch');
    expect(getAccountEpoch()).toBe(epoch0 + 1);

    emit(makeSnapshot({ signedIn: true, viewKey: 'acct-wb-b', hasScope: false, revoked: true }));
    expect(onCleared).toHaveBeenCalledWith('revoked');
    expect(getAccountEpoch()).toBe(epoch0 + 2);

    controller.dispose();
  });

  it('excludes user emails from stylist AI context and cancels stale streams on accountEpoch advance', async () => {
    const snapshot: WardrobeLiveSnapshot = {
      fetchedAt: '2026-12-23T00:00:00Z',
      user: { id: 'u1', email: 'clara.private@wardrowbe.example', displayName: 'Clara' },
      items: [],
      outfits: [],
      analytics: null,
      weather: null,
      itemTypes: [],
    };
    const messages = buildStylistMessages('Plan an outfit', snapshot, 'http://127.0.0.1:8000');
    expect(JSON.stringify(messages)).not.toContain('clara.private@wardrowbe.example');

    setRequireRuntimeOverride(async () => {
      advanceAccountEpoch();
      return {
        ok: true,
        scope: {
          signal: new AbortController().signal,
          client: { ai: { text: { streamTurn: vi.fn() } } },
        },
      } as never;
    });
    const result = await streamStylistAdvice({ prompt: 'Capsule trip', snapshot });
    expect(result.status).toBe('canceled');
  });
});
