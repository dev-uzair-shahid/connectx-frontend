import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '@/test/render';
import { ChatWorkspace } from './ChatWorkspace';

type SocketHandler = (...args: unknown[]) => void;

const listeners = new Map<string, Set<SocketHandler>>();
const mockSocket = {
  connected: false,
  connect: vi.fn(() => {
    mockSocket.connected = true;
    listeners.get('connect')?.forEach((fn) => fn());
  }),
  disconnect: vi.fn(() => {
    mockSocket.connected = false;
  }),
  emit: vi.fn(),
  on: vi.fn((event: string, handler: SocketHandler) => {
    const set = listeners.get(event) ?? new Set<SocketHandler>();
    set.add(handler);
    listeners.set(event, set);
  }),
  off: vi.fn((event: string, handler: SocketHandler) => {
    listeners.get(event)?.delete(handler);
  }),
};

vi.mock('@/lib/socket', () => ({
  createRealtimeSocket: () => mockSocket,
}));

describe('ChatWorkspace', () => {
  beforeEach(() => {
    listeners.clear();
    mockSocket.connected = false;
    mockSocket.connect.mockClear();
    mockSocket.disconnect.mockClear();
    mockSocket.emit.mockClear();
    mockSocket.on.mockClear();
    mockSocket.off.mockClear();
  });

  it('sends messages, receives realtime updates, and applies AI reply suggestions', async () => {
    const user = userEvent.setup();
    const storedMessages = [
      {
        id: 'm-1',
        roomId: 'general',
        sender: 'Alice',
        text: 'Can we ship CX-001 today?',
        createdAt: '2026-12-23T13:00:00.000Z',
      },
    ];

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      const method = init?.method ?? 'GET';

      if (url.endsWith('/rooms/general/messages') && method === 'GET') {
        return new Response(JSON.stringify(storedMessages), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      if (url.endsWith('/rooms/general/messages') && method === 'POST') {
        const body = JSON.parse(String(init?.body ?? '{}')) as { sender: string; text: string };
        const created = {
          id: 'm-2',
          roomId: 'general',
          sender: body.sender,
          text: body.text,
          createdAt: '2026-12-23T13:05:00.000Z',
        };
        storedMessages.push(created);
        return new Response(JSON.stringify(created), {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      if (url.endsWith('/rooms/general/suggest-reply') && method === 'POST') {
        return new Response(
          JSON.stringify({
            suggestions: [
              'Yes, tests are green and ready to ship.',
              'Let me run the final check first.',
              'Confirmed for today once CI passes.',
            ],
            summary: '#general (2 msgs): Alice asked about shipping CX-001.',
            model: 'fake-model',
            promptVersion: 'chat_suggest@v1',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }

      return new Response(JSON.stringify([]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    renderWithProviders(<ChatWorkspace />);

    expect(await screen.findByText('Can we ship CX-001 today?')).toBeInTheDocument();
    expect(screen.getByText('Realtime: connected')).toBeInTheDocument();
    expect(mockSocket.emit).toHaveBeenCalledWith('room:join', { roomId: 'general' });

    act(() => {
      listeners.get('room:message')?.forEach((fn) =>
        fn({
          id: 'm-live',
          roomId: 'general',
          sender: 'Bob',
          text: 'Realtime socket message!',
          createdAt: '2026-12-23T13:02:00.000Z',
        }),
      );
    });
    expect(await screen.findByText('Realtime socket message!')).toBeInTheDocument();

    const senderInput = screen.getByLabelText('Sender');
    const messageInput = screen.getByLabelText('Message');
    await user.clear(senderInput);
    await user.type(senderInput, 'Uzair');
    await user.type(messageInput, 'Running quality gate now.');
    await user.click(screen.getByRole('button', { name: 'Send' }));

    expect(await screen.findByText('Running quality gate now.')).toBeInTheDocument();
    await waitFor(() => {
      expect(messageInput).toHaveValue('');
    });

    await user.selectOptions(screen.getByLabelText('Reply tone'), 'friendly');
    await user.click(screen.getByRole('button', { name: 'AI Suggest Replies' }));

    const suggestionChip = await screen.findByRole('button', {
      name: 'Yes, tests are green and ready to ship.',
    });
    expect(
      screen.getByText('#general (2 msgs): Alice asked about shipping CX-001.'),
    ).toBeInTheDocument();

    await user.click(suggestionChip);
    expect(messageInput).toHaveValue('Yes, tests are green and ready to ship.');
  });
});
