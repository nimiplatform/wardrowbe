import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { WardrowbeDashboard } from '../../components/WardrowbeDashboard';
import { WardrowbeApiClient } from '../api';
import type { WardrowbeConnectionInfo, WardrobeLiveSnapshot } from '../types';

describe('Wardrowbe lookbook templates vs dated wear instances', () => {
  it('parses cloned_from_outfit_id and scheduled_for from live wear-today responses', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      Response.json({
        id: 'wear-instance-1',
        occasion: 'casual',
        scheduled_for: '2026-12-23',
        status: 'pending',
        name: 'Office Minimal',
        cloned_from_outfit_id: 'template-1',
        source: 'manual',
        items: [{ id: 'item-1', type: 'shirt', name: 'Oxford', primary_color: 'navy', position: 0 }],
        wear_count: null,
        last_worn_at: null,
        created_at: '2026-12-23T09:00:00Z',
      }),
    );

    const client = new WardrowbeApiClient({
      proxyBaseUrl: 'https://wardrowbe.invalid/_wardrowbe_proxy/http/127.0.0.1:8000',
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    const worn = await client.wearOutfitToday('template-1', true);
    expect(worn.id).toBe('wear-instance-1');
    expect(worn.scheduledFor).toBe('2026-12-23');
    expect(worn.clonedFromOutfitId).toBe('template-1');
  });

  it('renders Wear Today only on lookbook templates (scheduledFor === null), not dated wear logs', () => {
    const connection: WardrowbeConnectionInfo = {
      serverUrl: 'http://127.0.0.1:8000',
      serverOrigin: 'http://127.0.0.1:8000',
      label: 'Test Wardrowbe',
      hasAccessToken: true,
      updatedAt: '2026-12-23T09:00:00Z',
      sessionOnly: false,
      proxyBaseUrl: 'https://wardrowbe.invalid/_wardrowbe_proxy/http/127.0.0.1:8000',
    };
    const snapshot: WardrobeLiveSnapshot = {
      fetchedAt: '2026-12-23T09:00:00Z',
      user: { id: 'u1', email: 'u@example.org', displayName: 'Tester' },
      items: [],
      outfits: [
        {
          id: 'tpl-1',
          name: 'Reusable Lookbook Template',
          occasion: 'casual',
          status: 'pending',
          source: 'manual',
          scheduledFor: null,
          clonedFromOutfitId: null,
          season: null,
          formality: null,
          notes: null,
          wearCount: 1,
          lastWornAt: '2026-12-23',
          items: [],
          createdAt: '2026-12-23T08:00:00Z',
        },
        {
          id: 'wear-1',
          name: 'Dated Wear Record',
          occasion: 'casual',
          status: 'pending',
          source: 'manual',
          scheduledFor: '2026-12-23',
          clonedFromOutfitId: 'tpl-1',
          season: null,
          formality: null,
          notes: null,
          wearCount: 1,
          lastWornAt: '2026-12-23',
          items: [],
          createdAt: '2026-12-23T09:00:00Z',
        },
      ],
      analytics: null,
      weather: null,
      itemTypes: [],
    };

    render(
      <WardrowbeDashboard
        connection={connection}
        snapshot={snapshot}
        loading={false}
        error={null}
        transientNotice={null}
        outfitDraftName=""
        onOutfitDraftNameChange={() => undefined}
        onRefresh={async () => undefined}
        onOpenAi={() => undefined}
        onDisconnect={async () => undefined}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Outfits \(2\)/i }));

    const wearButtons = screen.getAllByRole('button', { name: 'Wear Today' });
    expect(wearButtons).toHaveLength(1);
    expect(screen.getByText('Worn 2026-12-23')).toBeInTheDocument();
  });
});
