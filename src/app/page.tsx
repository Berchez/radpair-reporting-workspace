import { Suspense } from 'react';
import { WorklistView } from '@/components/worklist/WorklistView';

function WorklistFallback() {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--surface-canvas)]">
      <div className="h-13 border-b border-[var(--border-subtle)] bg-[var(--surface-header)]" />
      <main className="mx-auto w-full max-w-[1380px] flex-1 px-4 py-8 sm:px-6">
        <div className="h-96 animate-pulse rounded-md border border-[var(--border-subtle)] bg-[var(--surface-panel)]" />
      </main>
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<WorklistFallback />}>
      <WorklistView />
    </Suspense>
  );
}
