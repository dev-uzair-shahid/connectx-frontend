import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/api-client';
import type {
  AttachmentListResponse,
  AttachmentPresignInput,
  AttachmentResponse,
  PresenceListResponse,
  PresenceUpsertInput,
  PresenceUser,
} from './schemas';

export const workspaceKeys = {
  presence: ['workspace', 'presence'] as const,
  attachments: ['workspace', 'attachments'] as const,
};

export function usePresenceList() {
  return useQuery({
    queryKey: workspaceKeys.presence,
    queryFn: () => apiRequest<PresenceListResponse>('/presence'),
  });
}

export function useUpsertPresence() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: PresenceUpsertInput) =>
      apiRequest<PresenceUser>('/presence', {
        method: 'POST',
        body: input,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: workspaceKeys.presence });
    },
  });
}

export function useAttachmentsList() {
  return useQuery({
    queryKey: workspaceKeys.attachments,
    queryFn: () => apiRequest<AttachmentListResponse>('/attachments'),
  });
}

export function usePresignAttachment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: AttachmentPresignInput) =>
      apiRequest<AttachmentResponse>('/attachments/presign', {
        method: 'POST',
        body: input,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: workspaceKeys.attachments });
    },
  });
}
