import { HealthStatus } from '@/features/health/HealthStatus';
import { env } from '@/lib/env';

export function HomePage() {
  return (
    <section aria-labelledby="home-title" className="space-y-4">
      <h1 id="home-title" className="text-3xl font-bold tracking-tight sm:text-4xl">
        {env.VITE_APP_NAME}
      </h1>
      <p className="max-w-2xl text-slate-600">Signal-first real-time communication fabric: private and group channels, live presence, delivery receipts, file sharing and context-aware AI copilots.</p>
      <div role="status" aria-live="polite">
        <HealthStatus />
      </div>
    </section>
  );
}
