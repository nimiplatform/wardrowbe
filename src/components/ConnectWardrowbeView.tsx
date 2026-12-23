import { AlertTriangle, CheckCircle2, KeyRound, Lock, Server, ShieldCheck, Shirt } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type {
  WardrowbeConnectionInfo,
  WardrowbeConnectionTestResult,
  WardrowbeHostBridge,
  WardrowbeReconnectHint,
} from '../wardrobe/types';

interface ConnectWardrowbeViewProps {
  readonly hostBridge: WardrowbeHostBridge | null;
  readonly reconnectHint: WardrowbeReconnectHint | null;
  readonly sessionNotice: string | null;
  readonly onConnected: (connection: WardrowbeConnectionInfo) => void;
}

export function ConnectWardrowbeView({
  hostBridge,
  reconnectHint,
  sessionNotice,
  onConnected,
}: ConnectWardrowbeViewProps) {
  const [serverUrl, setServerUrl] = useState(
    reconnectHint?.serverUrl ?? 'http://127.0.0.1:8000',
  );
  const [accessToken, setAccessToken] = useState('');
  const [label, setLabel] = useState(reconnectHint?.label ?? '');
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testResult, setTestResult] = useState<WardrowbeConnectionTestResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleTest = async () => {
    if (!hostBridge) {
      setErrorMessage('Native Electron host bridge is unavailable.');
      return;
    }
    setErrorMessage(null);
    setTestResult(null);
    setTesting(true);
    try {
      const result = await hostBridge.testConnection({ serverUrl, accessToken });
      setTestResult(result);
      if (!result.ok) setErrorMessage(result.error ?? 'Unable to verify Wardrowbe connection.');
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Connection test failed.');
    } finally {
      setTesting(false);
    }
  };

  const handleConnect = async (event: FormEvent) => {
    event.preventDefault();
    if (!hostBridge) {
      setErrorMessage('Native Electron host bridge is unavailable.');
      return;
    }
    setErrorMessage(null);
    setSaving(true);
    try {
      const verified = await hostBridge.testConnection({ serverUrl, accessToken });
      setTestResult(verified);
      if (!verified.ok) {
        setErrorMessage(verified.error ?? 'Connection verification failed.');
        return;
      }
      const saved = await hostBridge.saveConnection({
        serverUrl: verified.serverUrl ?? serverUrl,
        accessToken,
        label: label.trim() || verified.profile?.displayName || undefined,
      });
      setAccessToken('');
      onConnected(saved);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to save connection.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-full px-6 py-10">
      <div className="mx-auto max-w-2xl">
        <div className="mb-8 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl wb-btn-primary">
            <Shirt className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-editorial text-2xl font-semibold tracking-tight">
              Wardrowbe Companion
            </h1>
            <p className="text-sm wb-muted">
              Connect directly to your self-hosted Wardrowbe FastAPI v1 server.
            </p>
          </div>
        </div>

        {sessionNotice ? (
          <div
            role="status"
            className="mb-5 flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>{sessionNotice}</span>
          </div>
        ) : null}

        {reconnectHint ? (
          <div className="mb-5 flex items-start gap-2.5 rounded-xl border wb-surface-alt px-4 py-3 text-xs">
            <Lock className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-medium">Re-enter your Wardrowbe Bearer token to reconnect</p>
              <p className="mt-0.5 wb-muted">
                {reconnectHint.reason === 'legacy-plaintext-purged'
                  ? 'A legacy plaintext token was removed for safety. Re-enter it to store encrypted with OS safeStorage.'
                  : reconnectHint.reason === 'encryption-unavailable'
                    ? 'OS credential decryption is currently unavailable. Re-enter your token for a session-only connection.'
                    : 'Your previous connection used session-only memory.'}
              </p>
            </div>
          </div>
        ) : null}

        <form onSubmit={(e) => void handleConnect(e)} className="rounded-2xl border wb-surface p-6 shadow-sm">
          <div className="mb-5 flex items-center justify-between border-b pb-4">
            <h2 className="text-base font-semibold">Wardrowbe FastAPI v1 Connection</h2>
            <span className="inline-flex items-center gap-1.5 rounded-full wb-surface-alt px-2.5 py-1 text-xs font-medium wb-muted">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              Electron safeStorage
            </span>
          </div>

          <div className="space-y-4">
            <div>
              <label htmlFor="wb-server-url" className="mb-1.5 block text-xs font-medium">
                Self-Hosted Wardrowbe URL
              </label>
              <div className="relative">
                <Server className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 wb-muted" />
                <input
                  id="wb-server-url"
                  type="url"
                  required
                  value={serverUrl}
                  onChange={(e) => setServerUrl(e.target.value)}
                  placeholder="http://127.0.0.1:8000 or https://wardrowbe.home.arpa"
                  className="w-full rounded-lg border bg-transparent py-2 pr-3 pl-9 text-sm outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="wb-token" className="mb-1.5 block text-xs font-medium">
                Bearer Access Token (<code>/api/v1/auth/session</code>)
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 wb-muted" />
                <input
                  id="wb-token"
                  type="password"
                  required
                  autoComplete="off"
                  value={accessToken}
                  onChange={(e) => setAccessToken(e.target.value)}
                  placeholder="eyJhbGci..."
                  className="w-full rounded-lg border bg-transparent py-2 pr-3 pl-9 text-sm outline-none"
                />
              </div>
              <p className="mt-1.5 text-xs wb-muted">
                Issued by your Wardrowbe FastAPI server (<code>/api/v1/auth/sync</code>). Encrypted
                with OS safeStorage; never written to localStorage.
              </p>
            </div>

            <div>
              <label htmlFor="wb-label" className="mb-1.5 block text-xs font-medium">
                Closet Label (optional)
              </label>
              <input
                id="wb-label"
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Home Closet"
                className="w-full rounded-lg border bg-transparent px-3 py-2 text-sm outline-none"
              />
            </div>
          </div>

          {errorMessage ? (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-600"
            >
              {errorMessage}
            </div>
          ) : null}

          {testResult?.ok && testResult.profile ? (
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-700">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                Verified as <strong>{testResult.profile.displayName}</strong> at{' '}
                <strong>{testResult.serverOrigin}</strong>.
              </span>
            </div>
          ) : null}

          <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => void handleTest()}
              disabled={testing || saving || !accessToken.trim()}
              className="rounded-lg border px-4 py-2 text-sm font-medium disabled:opacity-50"
            >
              {testing ? 'Testing...' : 'Test Connection'}
            </button>
            <button
              type="submit"
              disabled={testing || saving || !accessToken.trim()}
              className="rounded-lg wb-btn-primary px-4 py-2 text-sm font-medium disabled:opacity-50"
            >
              {saving ? 'Connecting...' : 'Verify & Connect'}
            </button>
          </div>
        </form>

        <div className="mt-6 rounded-xl border wb-surface-alt p-4 text-xs wb-muted">
          <p className="font-semibold text-[var(--wb-ink)]">Honest Disconnected Wardrobe Companion</p>
          <p className="mt-1">
            Zero synthetic garments or sample outfits are seeded locally. Once connected, this
            companion queries live Wardrowbe FastAPI routes (<code>/api/v1/items</code>,{' '}
            <code>/api/v1/outfits</code>, <code>/api/v1/analytics</code>,{' '}
            <code>/api/v1/weather/current</code>) via an origin-allowlisted desktop proxy.
          </p>
        </div>
      </div>
    </div>
  );
}
