import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/api-client';
import type { ChatTone } from './schemas';

export interface ChatMessage {
  id: string;
  roomId: string;
  sender: string;
  text: string;
  createdAt: string;
}

export interface SendMessageInput {
  sender: string;
  text: string;
}

export interface SuggestReplyInput {
  tone?: ChatTone;
  messages?: Array<{ sender: string; text: string }>;
}

export interface SuggestReplyResponse {
  suggestions: string[];
  summary: string;
  model: string;
  promptVersion: string;
}

export const chatKeys = {
  all: ['chat'] as const,
  roomMessages: (roomId: string) => ['chat', 'rooms', roomId, 'messages'] as const,
};

export function mergeUniqueMessage(
  existing: ChatMessage[] | undefined,
  incoming: ChatMessage,
): ChatMessage[] {
  const current = Array.isArray(existing) ? existing : [];
  if (current.some((msg) => msg.id === incoming.id)) {
    return current;
  }
  return [...current, incoming];
}

export function useRoomMessages(roomId: string) {
  return useQuery({
    queryKey: chatKeys.roomMessages(roomId),
    queryFn: () => apiRequest<ChatMessage[]>(`/rooms/${encodeURIComponent(roomId)}/messages`),
  });
}

export function useSendMessage(roomId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SendMessageInput) =>
      apiRequest<ChatMessage>(`/rooms/${encodeURIComponent(roomId)}/messages`, {
        method: 'POST',
        body: input,
      }),
    onSuccess: (created) => {
      queryClient.setQueryData<ChatMessage[]>(chatKeys.roomMessages(roomId), (prev) =>
        mergeUniqueMessage(prev, created),
      );
    },
  });
}

export function useSuggestReply(roomId: string) {
  return useMutation({
    mutationFn: (input: SuggestReplyInput) =>
      apiRequest<SuggestReplyResponse>(`/rooms/${encodeURIComponent(roomId)}/suggest-reply`, {
        method: 'POST',
        body: input,
      }),
  });
}
