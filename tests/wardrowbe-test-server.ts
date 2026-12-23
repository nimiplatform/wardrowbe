import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';

export interface MockWardrowbeServerHandle {
  readonly baseUrl: string;
  readonly port: number;
  readonly items: Array<Record<string, unknown>>;
  readonly outfits: Array<Record<string, unknown>>;
  readonly close: () => Promise<void>;
}

const STUDIO_ALLOWED_KEYS = new Set([
  'items',
  'occasion',
  'name',
  'scheduled_for',
  'mark_worn',
  'source_item_id',
  'season',
  'formality',
  'palette',
  'notes',
]);

export async function startMockWardrowbeServer(options: {
  readonly validToken?: string;
  readonly redirectTargetUrl?: string;
} = {}): Promise<MockWardrowbeServerHandle> {
  const validToken = options.validToken ?? 'wardrowbe_jwt_secret_777';

  const item1Id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
  const item2Id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2';
  const items: Array<Record<string, unknown>> = [
    {
      id: item1Id,
      user_id: '00000000-0000-4000-8000-000000000001',
      name: 'Navy Merino Crewneck',
      type: 'sweater',
      subtype: 'crewneck',
      brand: 'Uniqlo',
      primary_color: 'navy',
      colors: ['navy'],
      style: ['minimalist'],
      season: ['fall', 'winter'],
      formality: 'smart-casual',
      status: 'ready',
      favorite: true,
      wear_count: 4,
      last_worn_at: '2026-12-20',
      needs_wash: false,
      wears_since_wash: 1,
      is_archived: false,
      image_path: 'u1/navy.jpg',
      thumbnail_url: null,
      image_url: null,
      created_at: '2026-12-01T10:00:00Z',
      updated_at: '2026-12-20T10:00:00Z',
    },
    {
      id: item2Id,
      user_id: '00000000-0000-4000-8000-000000000001',
      name: 'Charcoal Wool Trousers',
      type: 'pants',
      subtype: 'trousers',
      brand: 'COS',
      primary_color: 'charcoal',
      colors: ['charcoal'],
      style: ['tailored'],
      season: ['fall', 'winter'],
      formality: 'smart-casual',
      status: 'ready',
      favorite: false,
      wear_count: 2,
      last_worn_at: '2026-12-18',
      needs_wash: true,
      wears_since_wash: 4,
      is_archived: false,
      image_path: 'u1/pants.jpg',
      thumbnail_url: null,
      image_url: null,
      created_at: '2026-12-02T10:00:00Z',
      updated_at: '2026-12-18T10:00:00Z',
    },
  ];

  const outfits: Array<Record<string, unknown>> = [
    {
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1',
      name: 'Crisp Office Layers',
      occasion: 'office',
      status: 'accepted',
      source: 'studio',
      scheduled_for: '2026-12-22',
      season: 'winter',
      formality: 'smart-casual',
      notes: 'Comfortable warm combo',
      wear_count: 1,
      last_worn_at: '2026-12-22',
      items: [
        { id: item1Id, type: 'sweater', name: 'Navy Merino Crewneck', primary_color: 'navy', position: 0 },
        { id: item2Id, type: 'pants', name: 'Charcoal Wool Trousers', primary_color: 'charcoal', position: 1 },
      ],
      created_at: '2026-12-21T09:00:00Z',
    },
  ];

  const readJsonBody = async (req: IncomingMessage): Promise<Record<string, unknown>> => {
    const chunks: Buffer[] = [];
    for await (const chunk of req) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    const raw = Buffer.concat(chunks).toString('utf8');
    return raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
  };

  const sendJson = (res: ServerResponse, statusCode: number, body: unknown) => {
    res.writeHead(statusCode, { 'content-type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(body));
  };

  const server = createServer((req, res) => {
    void (async () => {
      const url = new URL(req.url ?? '/', 'http://127.0.0.1');

      if (url.pathname === '/api/v1/items/redirect-trap') {
        res.writeHead(302, {
          location: options.redirectTargetUrl ?? 'https://evil.example.org/api/v1/auth/session',
        });
        res.end();
        return;
      }

      if (req.headers.authorization !== `Bearer ${validToken}`) {
        sendJson(res, 401, { detail: 'Invalid authentication credentials', error_code: 'UNAUTHORIZED' });
        return;
      }

      if (req.method === 'GET' && url.pathname === '/api/v1/auth/session') {
        sendJson(res, 200, {
          id: '00000000-0000-4000-8000-000000000001',
          email: 'stylist@wardrowbe.example',
          display_name: 'Clara Stylist',
          onboarding_completed: true,
        });
        return;
      }

      if (req.method === 'GET' && url.pathname === '/api/v1/items') {
        sendJson(res, 200, {
          items,
          total: items.length,
          page: 1,
          page_size: 100,
          has_more: false,
        });
        return;
      }

      const wearMatch = url.pathname.match(/^\/api\/v1\/items\/([^/]+)\/wear$/);
      if (req.method === 'POST' && wearMatch) {
        const target = items.find((i) => i.id === wearMatch[1]);
        if (!target) {
          sendJson(res, 404, { detail: 'Item not found' });
          return;
        }
        target.wear_count = Number(target.wear_count) + 1;
        target.wears_since_wash = Number(target.wears_since_wash) + 1;
        target.last_worn_at = '2026-12-23';
        sendJson(res, 200, target);
        return;
      }

      const washMatch = url.pathname.match(/^\/api\/v1\/items\/([^/]+)\/wash$/);
      if (req.method === 'POST' && washMatch) {
        const target = items.find((i) => i.id === washMatch[1]);
        if (!target) {
          sendJson(res, 404, { detail: 'Item not found' });
          return;
        }
        target.needs_wash = false;
        target.wears_since_wash = 0;
        sendJson(res, 200, target);
        return;
      }

      if (req.method === 'GET' && url.pathname === '/api/v1/outfits') {
        sendJson(res, 200, {
          outfits,
          total: outfits.length,
          page: 1,
          page_size: 50,
          has_more: false,
        });
        return;
      }

      if (req.method === 'POST' && url.pathname === '/api/v1/outfits/studio') {
        const body = await readJsonBody(req);
        // Enforce upstream Pydantic extra="forbid"
        for (const key of Object.keys(body)) {
          if (!STUDIO_ALLOWED_KEYS.has(key)) {
            sendJson(res, 422, { detail: `Extra inputs are not permitted: ${key}` });
            return;
          }
        }
        const ids = Array.isArray(body.items) ? body.items : [];
        const created = {
          id: `bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb${String(outfits.length + 1).padStart(2, '0')}`,
          name: body.name ?? null,
          occasion: body.occasion ?? 'casual',
          status: 'accepted',
          source: 'studio',
          scheduled_for: body.scheduled_for ?? null,
          season: body.season ?? null,
          formality: body.formality ?? null,
          notes: body.notes ?? null,
          wear_count: body.mark_worn ? 1 : 0,
          last_worn_at: body.mark_worn ? '2026-12-23' : null,
          items: ids.map((id, idx) => {
            const match = items.find((i) => i.id === id);
            return {
              id,
              type: match?.type ?? 'unknown',
              name: match?.name ?? null,
              primary_color: match?.primary_color ?? null,
              position: idx,
            };
          }),
          created_at: new Date().toISOString(),
        };
        outfits.push(created);
        sendJson(res, 201, created);
        return;
      }

      const wearTodayMatch = url.pathname.match(/^\/api\/v1\/outfits\/([^/]+)\/wear-today$/);
      if (req.method === 'POST' && wearTodayMatch) {
        const target = outfits.find((o) => o.id === wearTodayMatch[1]);
        if (!target) {
          sendJson(res, 404, { detail: 'Outfit not found' });
          return;
        }
        target.wear_count = Number(target.wear_count) + 1;
        target.last_worn_at = '2026-12-23';
        sendJson(res, 200, target);
        return;
      }

      if (req.method === 'GET' && url.pathname === '/api/v1/analytics') {
        sendJson(res, 200, {
          wardrobe: {
            total_items: items.length,
            items_by_status: { ready: items.length },
            total_outfits: outfits.length,
            outfits_this_week: 1,
            outfits_this_month: outfits.length,
            acceptance_rate: 90,
            average_rating: 4.5,
            total_wears: items.reduce((acc, i) => acc + Number(i.wear_count), 0),
          },
          color_distribution: [{ color: 'navy', count: 1, percentage: 50 }],
          type_distribution: [{ type: 'sweater', count: 1, percentage: 50 }],
          most_worn: [],
          least_worn: [],
          never_worn: [],
          acceptance_trend: [],
          insights: ['Great taste! You accept 90% of suggestions.'],
          insight_items: [],
        });
        return;
      }

      if (req.method === 'GET' && url.pathname === '/api/v1/weather/current') {
        sendJson(res, 200, {
          temperature: 12.5,
          feels_like: 11.0,
          humidity: 60,
          precipitation_chance: 15,
          precipitation_mm: 0,
          wind_speed: 8,
          condition: 'Partly Cloudy',
          condition_code: 2,
          is_day: true,
          uv_index: 2,
          timestamp: '2026-12-23T08:00:00Z',
        });
        return;
      }

      sendJson(res, 404, { detail: `Unhandled Wardrowbe path: ${url.pathname}` });
    })();
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address() as AddressInfo;

  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    port: address.port,
    items,
    outfits,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
}
