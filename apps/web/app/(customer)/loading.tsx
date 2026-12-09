import { copy } from '@/lib/copy';

const block = 'animate-pulse rounded-card bg-surface-low motion-reduce:animate-none';

/**
 * Shown the moment a customer screen is tapped, while the server works out times (road times from Google can
 * take a few seconds on a cold start). Without it the old screen just sat there and looked frozen.
 */
export default function Loading() {
  return (
    <main aria-busy="true" className="mx-auto max-w-md space-y-5 p-4 lg:max-w-2xl lg:py-8">
      <span className="sr-only" role="status">
        {copy.loading}
      </span>
      <div className="flex items-center gap-3">
        <div className={`size-11 rounded-pill ${block}`} />
        <div className="flex-1 space-y-2">
          <div className={`h-3 w-24 ${block}`} />
          <div className={`h-5 w-40 ${block}`} />
        </div>
      </div>
      <div className={`h-12 rounded-pill ${block}`} />
      <div className="flex gap-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={`size-16 rounded-pill ${block}`} />
        ))}
      </div>
      {[0, 1, 2].map((i) => (
        <div key={i} className={`h-28 ${block}`} style={{ animationDelay: `${i * 120}ms` }} />
      ))}
    </main>
  );
}
