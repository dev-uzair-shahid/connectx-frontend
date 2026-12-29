import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import type { Socket } from 'socket.io-client';
import { Badge } from '@/components/ui/Badge';
import { createRealtimeSocket } from '@/lib/socket';
import {
  type ChatMessage,
  chatKeys,
  mergeUniqueMessage,
  useRoomMessages,
  useSendMessage,
  useSuggestReply,
} from './api';
import {
  type ChatRoomId,
  type ChatTone,
  ROOM_OPTIONS,
  type SendMessageFormValues,
  sendMessageSchema,
  TONE_OPTIONS,
} from './schemas';

type SocketStatus = 'connecting' | 'connected' | 'disconnected';

const SOCKET_STATUS_LABELS: Record<SocketStatus, { label: string; tone: 'neutral' | 'success' | 'danger' }> = {
  connecting: { label: 'Realtime: connecting…', tone: 'neutral' },
  connected: { label: 'Realtime: connected', tone: 'success' },
  disconnected: { label: 'Realtime: disconnected', tone: 'danger' },
};

export function ChatWorkspace() {
  const [roomId, setRoomId] = useState<ChatRoomId>('general');
  const [tone, setTone] = useState<ChatTone>('concise');
  const [socketStatus, setSocketStatus] = useState<SocketStatus>('connecting');
  const socketRef = useRef<Socket | null>(null);
  const roomRef = useRef<ChatRoomId>(roomId);

  const queryClient = useQueryClient();
  const messagesQuery = useRoomMessages(roomId);
  const sendMessage = useSendMessage(roomId);
  const suggestReply = useSuggestReply(roomId);

  const {
    register,
    handleSubmit,
    setValue,
    resetField,
    formState: { errors },
  } = useForm<SendMessageFormValues>({
    resolver: zodResolver(sendMessageSchema),
    defaultValues: { sender: 'Uzair', text: '' },
  });

  useEffect(() => {
    const socket = createRealtimeSocket();
    socketRef.current = socket;

    const handleConnect = () => {
      setSocketStatus('connected');
      socket.emit('room:join', { roomId: roomRef.current });
    };

    const handleDisconnect = () => {
      setSocketStatus('disconnected');
    };

    const handleRoomMessage = (incoming: ChatMessage) => {
      if (!incoming || !incoming.roomId) return;
      queryClient.setQueryData<ChatMessage[]>(chatKeys.roomMessages(incoming.roomId), (prev) =>
        mergeUniqueMessage(prev, incoming),
      );
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect_error', handleDisconnect);
    socket.on('room:message', handleRoomMessage);
    socket.connect();

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('connect_error', handleDisconnect);
      socket.off('room:message', handleRoomMessage);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [queryClient]);

  useEffect(() => {
    roomRef.current = roomId;
    const socket = socketRef.current;
    if (socket?.connected) {
      socket.emit('room:join', { roomId });
    }
  }, [roomId]);

  const handleSelectRoom = (nextRoom: ChatRoomId) => {
    setRoomId(nextRoom);
    suggestReply.reset();
  };

  const messages = Array.isArray(messagesQuery.data) ? messagesQuery.data : [];

  const onSubmit = async (values: SendMessageFormValues) => {
    await sendMessage.mutateAsync(values);
    resetField('text', { defaultValue: '' });
  };

  const handleRequestSuggestions = () => {
    suggestReply.mutate({ tone });
  };

  const handleUseSuggestion = (suggestion: string) => {
    setValue('text', suggestion, { shouldValidate: true, shouldDirty: true });
  };

  const statusBadge = SOCKET_STATUS_LABELS[socketStatus];

  return (
    <section
      aria-labelledby="chat-workspace-heading"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h2 id="chat-workspace-heading" className="text-xl font-semibold text-slate-900">
            Live Room Chat &amp; AI Copilot
          </h2>
          <p className="text-sm text-slate-500">
            Select a room, send live messages, and generate tone-aware AI reply suggestions.
          </p>
        </div>
        <div role="status" aria-live="polite">
          <Badge tone={statusBadge.tone}>{statusBadge.label}</Badge>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Chat rooms">
        {ROOM_OPTIONS.map((option) => {
          const active = option === roomId;
          return (
            <button
              key={option}
              type="button"
              aria-pressed={active}
              onClick={() => handleSelectRoom(option)}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                active
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              #{option}
            </button>
          );
        })}
      </div>

      <div className="mt-5 grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <div
            aria-label={`Messages in ${roomId}`}
            className="min-h-64 max-h-96 space-y-3 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-4"
          >
            {messagesQuery.isPending ? (
              <p className="text-sm text-slate-500">Loading messages…</p>
            ) : messagesQuery.isError ? (
              <p className="text-sm text-rose-600" role="alert">
                Unable to load room messages.
              </p>
            ) : messages.length === 0 ? (
              <p className="text-sm text-slate-500">
                No messages in #{roomId} yet. Start the conversation below.
              </p>
            ) : (
              messages.map((msg) => (
                <article
                  key={msg.id}
                  className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 shadow-xs"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900">{msg.sender}</span>
                    <time
                      dateTime={msg.createdAt}
                      className="text-xs text-slate-400"
                    >
                      {new Date(msg.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </time>
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{msg.text}</p>
                </article>
              ))
            )}
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-3" noValidate>
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="chat-sender"
                  className="block text-xs font-medium text-slate-700"
                >
                  Sender
                </label>
                <input
                  id="chat-sender"
                  type="text"
                  {...register('sender')}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  placeholder="Your name"
                />
                {errors.sender ? (
                  <p className="mt-1 text-xs text-rose-600" role="alert">
                    {errors.sender.message}
                  </p>
                ) : null}
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="chat-text"
                  className="block text-xs font-medium text-slate-700"
                >
                  Message
                </label>
                <div className="mt-1 flex gap-2">
                  <input
                    id="chat-text"
                    type="text"
                    {...register('text')}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    placeholder={`Message #${roomId}…`}
                  />
                  <button
                    type="submit"
                    disabled={sendMessage.isPending}
                    className="shrink-0 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                  >
                    {sendMessage.isPending ? 'Sending…' : 'Send'}
                  </button>
                </div>
                {errors.text ? (
                  <p className="mt-1 text-xs text-rose-600" role="alert">
                    {errors.text.message}
                  </p>
                ) : null}
              </div>
            </div>

            {sendMessage.isError ? (
              <p className="text-xs text-rose-600" role="alert">
                {sendMessage.error.message}
              </p>
            ) : null}
          </form>
        </div>

        <aside
          aria-label="AI Copilot"
          className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">AI Copilot</h3>
            <label htmlFor="copilot-tone" className="sr-only">
              Reply tone
            </label>
            <select
              id="copilot-tone"
              value={tone}
              onChange={(event) => setTone(event.target.value as ChatTone)}
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              {TONE_OPTIONS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleRequestSuggestions}
            disabled={messages.length === 0 || suggestReply.isPending}
            className="w-full rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            {suggestReply.isPending ? 'Generating replies…' : 'AI Suggest Replies'}
          </button>

          {suggestReply.isError ? (
            <p className="text-xs text-rose-600" role="alert">
              {suggestReply.error.message}
            </p>
          ) : null}

          {suggestReply.data ? (
            <div className="space-y-3">
              <div className="rounded-md border border-slate-200 bg-white p-3">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                  Thread Summary
                </p>
                <p className="mt-1 text-xs text-slate-700">{suggestReply.data.summary}</p>
                <p className="mt-2 text-[11px] text-slate-400">
                  {suggestReply.data.model} · {suggestReply.data.promptVersion}
                </p>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-600">
                  Click a suggestion to populate composer:
                </p>
                {suggestReply.data.suggestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => handleUseSuggestion(suggestion)}
                    className="w-full rounded-lg border border-indigo-200 bg-white px-3 py-2 text-left text-xs text-slate-800 transition hover:border-indigo-400 hover:bg-indigo-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              Post or load a message in #{roomId}, then click &ldquo;AI Suggest Replies&rdquo; for
              drafted responses.
            </p>
          )}
        </aside>
      </div>
    </section>
  );
}
