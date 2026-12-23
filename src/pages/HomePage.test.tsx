import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '@/test/render';
import { HomePage } from './HomePage';

vi.mock('@/lib/socket', () => ({
  createRealtimeSocket: () => ({
    connected: false,
    connect: vi.fn(),
    disconnect: vi.fn(),
    emit: vi.fn(),
    on: vi.fn(),
    off: vi.fn(),
  }),
}));

describe('HomePage', () => {
  it('shows healthy API status', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url.endsWith('/health')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({ status: 'ok', service: 'connectx-backend', version: '0.1.0' }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          ),
        );
      }
      return Promise.resolve(
        new Response(JSON.stringify([]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
    });

    renderWithProviders(<HomePage />);

    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(await screen.findByText(/connectx-backend v0\.1\.0: ok/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Live Room Chat & AI Copilot/i })).toBeInTheDocument();
  });

  it('shows unavailable state when the API fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));

    renderWithProviders(<HomePage />);

    expect(await screen.findByText('API unavailable')).toBeInTheDocument();
  });
});
