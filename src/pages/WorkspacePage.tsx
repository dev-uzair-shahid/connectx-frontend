import { PresenceAndFiles } from '@/features/workspace/PresenceAndFiles';

export function WorkspacePage() {
  return (
    <section aria-labelledby="workspace-title" className="space-y-6">
      <div>
        <h1 id="workspace-title" className="text-3xl font-bold tracking-tight">
          Workspace
        </h1>
        <p className="mt-1 text-slate-600">
          Live participant presence and validated file attachment metadata.
        </p>
      </div>
      <PresenceAndFiles />
    </section>
  );
}
