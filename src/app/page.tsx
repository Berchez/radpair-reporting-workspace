import { Suspense } from 'react';
import { WorklistView } from '@/components/worklist/WorklistView';

function WorklistFallback() {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--surface-canvas)]">
      <header className="h-13 border-b border-[var(--border-subtle)] bg-[var(--surface-header)]" />
      <main className="mx-auto flex w-full max-w-[1380px] flex-1 flex-col px-4 pt-6 pb-10 sm:px-6 sm:pt-8 sm:pb-12">
        <div className="mb-4 h-11 animate-pulse rounded bg-[var(--surface-subtle)]" />
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-5 xl:grid-cols-[minmax(0,1fr)_400px]">
          <div className="min-h-[760px] animate-pulse rounded-md border border-[var(--border-subtle)] bg-[var(--surface-panel)]" />
          <div className="hidden min-h-[590px] animate-pulse rounded-md border border-[var(--border-subtle)] bg-[var(--surface-panel)] lg:block" />
        </div>
      </main>
      <footer className="mt-auto h-[53px] border-t border-[var(--border-subtle)] bg-[var(--surface-header)]" />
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
