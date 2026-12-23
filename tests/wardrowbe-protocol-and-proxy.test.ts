// @vitest-environment node
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  encodeWardrowbeProxyBaseUrl,
  handleWardrowbeProxyRequest,
  testWardrowbeConnection,
  WARDROWBE_USER_CONFIRMED_HEADER,
  WardrowbeConnectionStore,
  WardrowbeOriginAllowlist,
  type WardrowbeSecretCipher,
} from '../src-electron/wardrowbe-proxy';
import { WardrowbeApiClient } from '../src/wardrobe/api';
import { startMockWardrowbeServer, type MockWardrowbeServerHandle } from './wardrowbe-test-server';

const tempDirs: string[] = [];
const servers: MockWardrowbeServerHandle[] = [];

const mockCipher: WardrowbeSecretCipher = {
  isAvailable: () => true,
  encrypt: (plain) => Buffer.from(`enc:${plain}`, 'utf8').toString('base64'),
  decrypt: (cipher) => {
    const decoded = Buffer.from(cipher, 'base64').toString('utf8');
    if (!decoded.startsWith('enc:')) throw new Error('Bad cipher');
    return decoded.slice(4);
  },
};

afterEach(async () => {
  while (servers.length > 0) await servers.pop()!.close();
  while (tempDirs.length > 0) await rm(tempDirs.pop()!, { force: true, recursive: true });
});

describe('Wardrowbe FastAPI v1 loopback protocol, safeStorage & proxy guards', () => {
  it('verifies Bearer JWT against /api/v1/auth/session and rejects invalid tokens', async () => {
    const server = await startMockWardrowbeServer();
    servers.push(server);

    const ok = await testWardrowbeConnection({
      serverUrl: server.baseUrl,
      accessToken: 'wardrowbe_jwt_secret_777',
    });
    expect(ok.ok).toBe(true);
    expect(ok.profile?.displayName).toBe('Clara Stylist');

    const bad = await testWardrowbeConnection({
      serverUrl: server.baseUrl,
      accessToken: 'bad_jwt',
    });
    expect(bad.ok).toBe(false);
    expect(bad.statusCode).toBe(401);
  });

  it('encrypts Bearer access token with safeStorage and purges legacy plaintext on load', async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'wardrowbe-store-'));
    tempDirs.push(dir);
    const connPath = path.join(dir, 'connection.json');
    const allowPath = path.join(dir, 'proxy-allowlist.json');

    const store = new WardrowbeConnectionStore(
      connPath,
      new WardrowbeOriginAllowlist(allowPath),
      mockCipher,
    );
    await store.save({
      serverUrl: 'http://127.0.0.1:8000',
      accessToken: 'Bearer jwt_secret_token_abc',
      label: 'Home Closet',
    });
    const rawDisk = await readFile(connPath, 'utf8');
    expect(rawDisk).not.toContain('jwt_secret_token_abc');
    expect(rawDisk).toContain('accessTokenEncrypted');

    const reloaded = new WardrowbeConnectionStore(
      connPath,
      new WardrowbeOriginAllowlist(allowPath),
      mockCipher,
    );
    expect((await reloaded.load())?.accessToken).toBe('jwt_secret_token_abc');

    await writeFile(
      connPath,
      JSON.stringify({ serverUrl: 'http://127.0.0.1:8000', accessToken: 'plaintext_jwt' }),
      'utf8',
    );
    const purgeStore = new WardrowbeConnectionStore(
      connPath,
      new WardrowbeOriginAllowlist(allowPath),
      mockCipher,
    );
    expect(await purgeStore.load()).toBeNull();
    expect(purgeStore.getReconnectHint()?.reason).toBe('legacy-plaintext-purged');
    expect(await readFile(connPath, 'utf8')).not.toContain('plaintext_jwt');
  });

  it('round-trips items, wear/wash logs, studio outfits (extra=forbid), analytics & weather via proxy', async () => {
    const server = await startMockWardrowbeServer();
    servers.push(server);

    const rendererOrigin = 'https://wardrowbe.invalid';
    const allowlist = new WardrowbeOriginAllowlist(null, [server.baseUrl]);
    const proxyBase = encodeWardrowbeProxyBaseUrl(server.baseUrl, rendererOrigin);

    const proxiedFetch: typeof fetch = async (input, init) => {
      const req = new Request(typeof input === 'string' ? input : input.toString(), {
        ...init,
        headers: {
          ...(init?.headers ? Object.fromEntries(new Headers(init.headers).entries()) : {}),
          origin: rendererOrigin,
        },
      });
      return handleWardrowbeProxyRequest(req, {
        allowlist,
        activeServerUrl: server.baseUrl,
        getActiveAuthHeaders: () => ({ authorization: 'Bearer wardrowbe_jwt_secret_777' }),
        rendererOrigin,
      });
    };

    const client = new WardrowbeApiClient({ proxyBaseUrl: proxyBase, fetchImpl: proxiedFetch });
    const snap = await client.fetchSnapshot();
    expect(snap.items).toHaveLength(2);
    expect(snap.outfits).toHaveLength(1);
    expect(snap.analytics?.totalItems).toBe(2);
    expect(snap.weather?.condition).toBe('Partly Cloudy');

    // Log wear & wash persisted to server
    const worn = await client.logItemWear(snap.items[0]!.id, { occasion: 'casual' }, true);
    expect(worn.wearCount).toBe(5);
    const washed = await client.logItemWash(snap.items[1]!.id, true);
    expect(washed.needsWash).toBe(false);

    // Create studio outfit honoring Pydantic extra="forbid"
    const outfit = await client.createStudioOutfit(
      {
        items: [snap.items[0]!.id, snap.items[1]!.id],
        occasion: 'office',
        name: 'Winter Monotone',
        markWorn: true,
      },
      true,
    );
    expect(outfit.name).toBe('Winter Monotone');
    expect(outfit.wearCount).toBe(1);
    expect(server.outfits).toHaveLength(2);

    // Log wear-today on existing outfit
    const wornOutfit = await client.wearOutfitToday(snap.outfits[0]!.id, true);
    expect(wornOutfit.wearCount).toBe(2);

    // Unconfirmed mutation blocked
    await expect(client.logItemWear(snap.items[0]!.id, {}, false)).rejects.toMatchObject({
      statusCode: 403,
    });
  });

  it('blocks DELETE, SSRF metadata hosts, and cross-origin redirect credential leaks', async () => {
    const server = await startMockWardrowbeServer();
    servers.push(server);

    const rendererOrigin = 'https://wardrowbe.invalid';
    const allowlist = new WardrowbeOriginAllowlist(null, [server.baseUrl]);
    const proxyBase = encodeWardrowbeProxyBaseUrl(server.baseUrl, rendererOrigin);
    const opts = {
      allowlist,
      activeServerUrl: server.baseUrl,
      getActiveAuthHeaders: () => ({ authorization: 'Bearer wardrowbe_jwt_secret_777' }),
      rendererOrigin,
    };

    const delRes = await handleWardrowbeProxyRequest(
      new Request(`${proxyBase}/api/v1/items/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1`, {
        method: 'DELETE',
        headers: { origin: rendererOrigin, [WARDROWBE_USER_CONFIRMED_HEADER]: 'true' },
      }),
      opts,
    );
    expect(delRes.status).toBe(405);

    const ssrfRes = await handleWardrowbeProxyRequest(
      new Request(`${rendererOrigin}/_wardrowbe_proxy/http/169.254.169.254/latest/meta-data`, {
        method: 'GET',
        headers: { origin: rendererOrigin },
      }),
      opts,
    );
    expect(ssrfRes.status).toBe(403);

    const redirectRes = await handleWardrowbeProxyRequest(
      new Request(`${proxyBase}/api/v1/items/redirect-trap`, {
        method: 'GET',
        headers: { origin: rendererOrigin },
      }),
      opts,
    );
    expect(redirectRes.status).toBe(403);
  });
});
