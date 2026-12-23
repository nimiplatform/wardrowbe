import { useCallback, useEffect, useRef, useState } from 'react';
import { AiStylistDrawer } from './components/AiStylistDrawer';
import { ConnectWardrowbeView } from './components/ConnectWardrowbeView';
import { WardrowbeDashboard } from './components/WardrowbeDashboard';
import {
  abortAllActiveNimiOperations,
  createPassiveNimiLifecycleController,
  getAccountEpoch,
} from './nimi/runtime';
import { WardrowbeApiClient } from './wardrobe/api';
import type {
  WardrowbeConnectionInfo,
  WardrowbeHostBridge,
  WardrobeLiveSnapshot,
  WardrowbeReconnectHint,
} from './wardrobe/types';

export interface AppProps {
  readonly hostBridge?: WardrowbeHostBridge | null;
}

export function App({ hostBridge }: AppProps = {}) {
  const bridge = hostBridge !== undefined ? hostBridge : (window.wardrowbeNimiHost ?? null);

  const [booting, setBooting] = useState(true);
  const [connection, setConnection] = useState<WardrowbeConnectionInfo | null>(null);
  const [reconnectHint, setReconnectHint] = useState<WardrowbeReconnectHint | null>(null);
  const [snapshot, setSnapshot] = useState<WardrobeLiveSnapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  const [transientNotice, setTransientNotice] = useState<string | null>(null);
  const [aiOpen, setAiOpen] = useState(false);
  const [sessionRevision, setSessionRevision] = useState(0);
  const [outfitDraftName, setOutfitDraftName] = useState('');

  const fetchAbortRef = useRef<AbortController | null>(null);

  const loadSnapshot = useCallback(async (conn: WardrowbeConnectionInfo) => {
    fetchAbortRef.current?.abort();
    const controller = new AbortController();
    fetchAbortRef.current = controller;
    const startEpoch = getAccountEpoch();
    setLoading(true);
    setError(null);
    try {
      const client = new WardrowbeApiClient({ proxyBaseUrl: conn.proxyBaseUrl });
      const next = await client.fetchSnapshot(controller.signal);
      if (controller.signal.aborted || startEpoch !== getAccountEpoch()) return;
      setSnapshot(next);
    } catch (err) {
      if (controller.signal.aborted || startEpoch !== getAccountEpoch()) return;
      setError(err instanceof Error ? err.message : 'Unable to fetch Wardrowbe data.');
    } finally {
      if (fetchAbortRef.current === controller) {
        fetchAbortRef.current = null;
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    let active = true;
    const bootstrap = async () => {
      if (!bridge) {
        if (active) setBooting(false);
        return;
      }
      try {
        const [conn, hint] = await Promise.all([
          bridge.getConnection(),
          bridge.getReconnectHint(),
        ]);
        if (!active) return;
        setConnection(conn);
        setReconnectHint(hint);
        if (conn) void loadSnapshot(conn);
      } finally {
        if (active) setBooting(false);
      }
    };
    void bootstrap();
    return () => {
      active = false;
    };
  }, [bridge, loadSnapshot]);

  useEffect(() => {
    const lifecycle = createPassiveNimiLifecycleController({
      onAbortInFlightWork: () => {
        fetchAbortRef.current?.abort();
      },
      onTransientDisconnect: () => {
        setTransientNotice(
          'Nimi PC temporarily disconnected — your active Wardrowbe session and outfit drafts are preserved.',
        );
      },
      onAccountSessionCleared: (reason) => {
        fetchAbortRef.current?.abort();
        abortAllActiveNimiOperations();
        setAiOpen(false);
        setConnection(null);
        setSnapshot(null);
        setOutfitDraftName('');
        setTransientNotice(null);
        setSessionRevision((n) => n + 1);
        setSessionNotice(
          reason === 'revoked'
            ? 'Nimi access was revoked. Wardrowbe credentials and active closet data were cleared.'
            : reason === 'account-switch'
              ? 'Nimi account switched. Reconnect your Wardrowbe server for this account.'
              : 'Signed out of Nimi. Wardrowbe credentials and active closet data were cleared.',
        );
        void bridge?.disconnect().catch(() => undefined);
      },
      onViewKeyChange: (viewKey) => {
        if (viewKey) setTransientNotice(null);
      },
    });
    return () => lifecycle.dispose();
  }, [bridge]);

  const handleConnected = (next: WardrowbeConnectionInfo) => {
    setSessionNotice(null);
    setTransientNotice(null);
    setReconnectHint(null);
    setConnection(next);
    void loadSnapshot(next);
  };

  const handleDisconnect = async () => {
    fetchAbortRef.current?.abort();
    abortAllActiveNimiOperations();
    setAiOpen(false);
    await bridge?.disconnect().catch(() => undefined);
    setConnection(null);
    setSnapshot(null);
    setOutfitDraftName('');
    setSessionRevision((n) => n + 1);
  };

  if (booting) {
    return (
      <div className="flex h-full items-center justify-center text-sm wb-muted">
        Initializing Wardrowbe Companion...
      </div>
    );
  }

  if (!connection) {
    return (
      <ConnectWardrowbeView
        hostBridge={bridge}
        reconnectHint={reconnectHint}
        sessionNotice={sessionNotice}
        onConnected={handleConnected}
      />
    );
  }

  return (
    <>
      <WardrowbeDashboard
        connection={connection}
        snapshot={snapshot}
        loading={loading}
        error={error}
        transientNotice={transientNotice}
        outfitDraftName={outfitDraftName}
        onOutfitDraftNameChange={setOutfitDraftName}
        onRefresh={() => loadSnapshot(connection)}
        onOpenAi={() => setAiOpen(true)}
        onDisconnect={handleDisconnect}
      />
      <AiStylistDrawer
        open={aiOpen}
        snapshot={snapshot}
        serverOrigin={connection.serverOrigin}
        sessionRevision={sessionRevision}
        onClose={() => setAiOpen(false)}
      />
    </>
  );
}

export default App;
