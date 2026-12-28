import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '@/test/render';
import { PresenceAndFiles } from './PresenceAndFiles';

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('PresenceAndFiles', () => {
  it('loads presence users and attachments, then updates presence', async () => {
    const users = [
      {
        userId: 'user-0',
        displayName: 'Alice',
        status: 'online',
        updatedAt: '2026-12-28T05:00:00.000Z',
      },
    ];

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith('/presence') && (!init?.method || init.method === 'GET')) {
        return jsonResponse({ users });
      }
      if (url.endsWith('/presence') && init?.method === 'POST') {
        const body = JSON.parse(String(init.body));
        const updated = { ...body, updatedAt: '2026-12-28T05:10:00.000Z' };
        users.push(updated);
        return jsonResponse(updated, 200);
      }
      if (url.endsWith('/attachments')) {
        return jsonResponse({ items: [] });
      }
      return jsonResponse({ error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
    });

    const user = userEvent.setup();
    renderWithProviders(<PresenceAndFiles />);

    expect(await screen.findByText('Alice')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Status'), 'away');
    await user.click(screen.getByRole('button', { name: 'Update Presence' }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        expect.stringMatching(/\/presence$/),
        expect.objectContaining({ method: 'POST' }),
      );
    });
    expect(await screen.findByText('Uzair Shahid')).toBeInTheDocument();
  });

  it('rejects disallowed MIME type client-side and submits valid attachment presign', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith('/presence')) {
        return jsonResponse({ users: [] });
      }
      if (url.endsWith('/attachments') && (!init?.method || init.method === 'GET')) {
        return jsonResponse({ items: [] });
      }
      if (url.endsWith('/attachments/presign') && init?.method === 'POST') {
        return jsonResponse(
          {
            attachmentId: 'att_1',
            roomId: 'general',
            filename: 'architecture-notes.md',
            mimeType: 'text/markdown',
            sizeBytes: 2048,
            category: 'document',
            status: 'ready',
            summary: 'Document summary of architecture notes.',
            safetyNote: 'No executable or script indicators detected.',
            createdAt: '2026-12-28T05:12:00.000Z',
          },
          201,
        );
      }
      return jsonResponse({ error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
    });

    const user = userEvent.setup();
    renderWithProviders(<PresenceAndFiles />);

    const mimeInput = screen.getByLabelText('MIME Type');
    await user.clear(mimeInput);
    await user.type(mimeInput, 'application/x-msdownload');
    await user.click(screen.getByRole('button', { name: 'Validate & Presign' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/Unsupported MIME type/);
    expect(fetchSpy).not.toHaveBeenCalledWith(
      expect.stringMatching(/\/attachments\/presign$/),
      expect.anything(),
    );

    await user.clear(mimeInput);
    await user.type(mimeInput, 'text/markdown');
    await user.type(screen.getByLabelText('Text Preview (optional)'), 'Presence & receipts notes');
    await user.click(screen.getByRole('button', { name: 'Validate & Presign' }));

    expect(await screen.findByText('Document summary of architecture notes.')).toBeInTheDocument();
    expect(screen.getByText(/No executable or script indicators detected\./)).toBeInTheDocument();
  });
});
