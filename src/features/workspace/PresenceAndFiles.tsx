import { useState, type FormEvent } from 'react';
import { Badge } from '@/components/ui/Badge';
import {
  useAttachmentsList,
  usePresenceList,
  usePresignAttachment,
  useUpsertPresence,
} from './api';
import {
  ALLOWED_ATTACHMENT_MIME_TYPES,
  PRESENCE_STATUSES,
  attachmentPresignSchema,
  presenceUpsertSchema,
  type AttachmentResponse,
  type PresenceStatus,
} from './schemas';

function presenceTone(status: PresenceStatus): 'success' | 'neutral' | 'danger' {
  if (status === 'online') return 'success';
  if (status === 'away') return 'neutral';
  return 'danger';
}

export function PresenceAndFiles() {
  const presenceQuery = usePresenceList();
  const upsertPresence = useUpsertPresence();
  const attachmentsQuery = useAttachmentsList();
  const presignAttachment = usePresignAttachment();

  const [userId, setUserId] = useState('user-1');
  const [displayName, setDisplayName] = useState('Uzair Shahid');
  const [status, setStatus] = useState<PresenceStatus>('online');
  const [presenceFormError, setPresenceFormError] = useState<string | null>(null);

  const [roomId, setRoomId] = useState('general');
  const [filename, setFilename] = useState('architecture-notes.md');
  const [mimeType, setMimeType] = useState('text/markdown');
  const [sizeBytes, setSizeBytes] = useState('2048');
  const [textPreview, setTextPreview] = useState('');
  const [attachmentFormError, setAttachmentFormError] = useState<string | null>(null);
  const [latestPresigned, setLatestPresigned] = useState<AttachmentResponse | null>(null);

  function handlePresenceSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPresenceFormError(null);
    const parsed = presenceUpsertSchema.safeParse({ userId, displayName, status });
    if (!parsed.success) {
      setPresenceFormError(parsed.error.issues[0]?.message ?? 'Invalid presence input');
      return;
    }
    upsertPresence.mutate(parsed.data);
  }

  function handleAttachmentSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAttachmentFormError(null);

    const parsed = attachmentPresignSchema.safeParse({
      roomId,
      filename,
      mimeType,
      sizeBytes,
      textPreview: textPreview.trim() ? textPreview : undefined,
    });

    if (!parsed.success) {
      setAttachmentFormError(parsed.error.issues[0]?.message ?? 'Invalid attachment metadata');
      return;
    }

    presignAttachment.mutate(parsed.data, {
      onSuccess: (created) => {
        setLatestPresigned(created);
      },
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section
        aria-labelledby="presence-heading"
        className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
      >
        <h2 id="presence-heading" className="text-xl font-semibold text-slate-900">
          Presence & Availability
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Update your live status and inspect active participants.
        </p>

        <form onSubmit={handlePresenceSubmit} className="mt-4 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="presence-user-id" className="block text-sm font-medium text-slate-700">
                User ID
              </label>
              <input
                id="presence-user-id"
                type="text"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            <div>
              <label
                htmlFor="presence-display-name"
                className="block text-sm font-medium text-slate-700"
              >
                Display Name
              </label>
              <input
                id="presence-display-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>

          <div>
            <label htmlFor="presence-status" className="block text-sm font-medium text-slate-700">
              Status
            </label>
            <select
              id="presence-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as PresenceStatus)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              {PRESENCE_STATUSES.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>

          {presenceFormError ? (
            <p role="alert" className="text-sm text-rose-600">
              {presenceFormError}
            </p>
          ) : null}
          {upsertPresence.isError ? (
            <p role="alert" className="text-sm text-rose-600">
              {upsertPresence.error.message}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={upsertPresence.isPending}
            className="inline-flex items-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50"
          >
            {upsertPresence.isPending ? 'Updating…' : 'Update Presence'}
          </button>
        </form>

        <div className="mt-6 border-t border-slate-200 pt-4">
          <h3 className="text-sm font-semibold text-slate-800">Active Users</h3>
          {presenceQuery.isPending ? (
            <p className="mt-2 text-sm text-slate-500">Loading presence…</p>
          ) : presenceQuery.isError ? (
            <p role="alert" className="mt-2 text-sm text-rose-600">
              Unable to load presence list
            </p>
          ) : presenceQuery.data.users.length === 0 ? (
            <p className="mt-2 text-sm text-slate-500">No active presence entries yet.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {presenceQuery.data.users.map((user) => (
                <li
                  key={user.userId}
                  className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-3 py-2"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-900">{user.displayName}</p>
                    <p className="text-xs text-slate-500">{user.userId}</p>
                  </div>
                  <Badge tone={presenceTone(user.status)}>{user.status}</Badge>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section
        aria-labelledby="attachments-heading"
        className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
      >
        <h2 id="attachments-heading" className="text-xl font-semibold text-slate-900">
          File Attachment Validator & Presign
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Validate metadata against allowed types (max 25 MiB) and generate an AI summary.
        </p>

        <form onSubmit={handleAttachmentSubmit} className="mt-4 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="att-room-id" className="block text-sm font-medium text-slate-700">
                Room ID
              </label>
              <input
                id="att-room-id"
                type="text"
                value={roomId}
                onChange={(e) => setRoomId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            <div>
              <label htmlFor="att-filename" className="block text-sm font-medium text-slate-700">
                Filename
              </label>
              <input
                id="att-filename"
                type="text"
                value={filename}
                onChange={(e) => setFilename(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="att-mime-type" className="block text-sm font-medium text-slate-700">
                MIME Type
              </label>
              <input
                id="att-mime-type"
                type="text"
                list="allowed-mime-types"
                value={mimeType}
                onChange={(e) => setMimeType(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              <datalist id="allowed-mime-types">
                {ALLOWED_ATTACHMENT_MIME_TYPES.map((mime) => (
                  <option key={mime} value={mime} />
                ))}
              </datalist>
            </div>
            <div>
              <label htmlFor="att-size-bytes" className="block text-sm font-medium text-slate-700">
                Size (bytes)
              </label>
              <input
                id="att-size-bytes"
                type="number"
                value={sizeBytes}
                onChange={(e) => setSizeBytes(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>

          <div>
            <label htmlFor="att-text-preview" className="block text-sm font-medium text-slate-700">
              Text Preview (optional)
            </label>
            <textarea
              id="att-text-preview"
              rows={2}
              value={textPreview}
              onChange={(e) => setTextPreview(e.target.value)}
              placeholder="Paste a short excerpt for AI summarization..."
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          {attachmentFormError ? (
            <p role="alert" className="text-sm text-rose-600">
              {attachmentFormError}
            </p>
          ) : null}
          {presignAttachment.isError ? (
            <p role="alert" className="text-sm text-rose-600">
              {presignAttachment.error.message}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={presignAttachment.isPending}
            className="inline-flex items-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50"
          >
            {presignAttachment.isPending ? 'Presigning…' : 'Validate & Presign'}
          </button>
        </form>

        {latestPresigned ? (
          <div
            aria-label="Latest presigned attachment"
            className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50/60 p-4 text-sm"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-slate-900">{latestPresigned.filename}</span>
              <Badge tone="success">{latestPresigned.category}</Badge>
              <Badge>{latestPresigned.status}</Badge>
            </div>
            <p className="mt-2 text-slate-700">
              {latestPresigned.summary ?? 'No AI summary returned.'}
            </p>
            <p className="mt-1 text-xs text-slate-600">Safety: {latestPresigned.safetyNote}</p>
          </div>
        ) : null}

        <div className="mt-6 border-t border-slate-200 pt-4">
          <h3 className="text-sm font-semibold text-slate-800">Presigned Attachments</h3>
          {attachmentsQuery.isPending ? (
            <p className="mt-2 text-sm text-slate-500">Loading attachments…</p>
          ) : attachmentsQuery.isError ? (
            <p role="alert" className="mt-2 text-sm text-rose-600">
              Unable to load attachments
            </p>
          ) : attachmentsQuery.data.items.length === 0 ? (
            <p className="mt-2 text-sm text-slate-500">No presigned attachments yet.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {attachmentsQuery.data.items.map((item) => (
                <li
                  key={item.attachmentId}
                  className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium text-slate-900">{item.filename}</span>
                    <div className="flex items-center gap-2">
                      <Badge>{item.category}</Badge>
                      <Badge tone="success">{item.status}</Badge>
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Room: {item.roomId} · {item.mimeType} · {item.sizeBytes} bytes
                  </p>
                  {item.summary ? <p className="mt-1 text-slate-700">{item.summary}</p> : null}
                  <p className="mt-1 text-xs text-slate-600">{item.safetyNote}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
