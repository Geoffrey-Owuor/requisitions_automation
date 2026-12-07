// Stand-in for an analytics dashboard while its figures load, shaped like
// components/Analytics: six stat tiles, a full-width chart and a grid of
// chart cards.

const bar = "rounded-md bg-neutral-200";
const softBar = "rounded-md bg-neutral-100";

function CardSkeleton({ height }: { height: string }) {
  return (
    <div className="rounded-surface space-y-3 border border-neutral-200 bg-white p-4">
      <div className="space-y-1.5">
        <div className={`h-3.5 w-40 ${bar}`} />
        <div className={`h-3 w-56 ${softBar}`} />
      </div>
      <div className={`rounded-control ${height} bg-neutral-100`} />
    </div>
  );
}

export default function AnalyticsSkeleton() {
  return (
    <div aria-hidden className="animate-pulse space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div
            key={i}
            className="rounded-surface space-y-3 border border-neutral-200 bg-white p-4"
          >
            <div className={`h-3 w-28 ${softBar}`} />
            <div className={`h-6 w-20 ${bar}`} />
            <div className={`h-3 w-32 ${softBar}`} />
          </div>
        ))}
      </div>
      <CardSkeleton height="h-64" />
      <div className="grid gap-4 lg:grid-cols-2">
        {Array.from({ length: 4 }, (_, i) => (
          <CardSkeleton key={i} height="h-40" />
        ))}
      </div>
    </div>
  );
}

// The whole analytics page while the server works out which dashboard to
// show and loads its filters (app/(protected)/dashboard/analytics/
// loading.tsx): the title, the dashboard switcher bar, the filters card and
// the figures. General on purpose, since the dashboard isn't known yet.
export function AnalyticsPageSkeleton() {
  return (
    <div aria-hidden className="flex min-h-full w-full shrink-0 flex-col">
      <div className="animate-pulse">
        <div className="mx-auto w-full max-w-7xl space-y-2 px-2 pt-4 pb-3">
          <div className="flex items-center gap-2">
            <div className="h-5 w-5 rounded-md bg-neutral-200" />
            <div className={`h-5 w-64 ${bar}`} />
          </div>
          <div className={`h-4 w-96 max-w-full ${softBar}`} />
        </div>
        <div className="border-b border-neutral-200 bg-white">
          <div className="mx-auto flex max-w-7xl items-center gap-3 px-2 py-2">
            <div className="flex flex-1 gap-1">
              {["w-20", "w-20", "w-24", "w-14", "w-32"].map((width, i) => (
                <div
                  key={i}
                  className={`rounded-compact h-7 ${width} ${i === 0 ? "bg-neutral-300" : "bg-neutral-100"}`}
                />
              ))}
            </div>
            <div className="rounded-control h-8 w-40 bg-neutral-100" />
          </div>
        </div>
      </div>

      <div className="mx-auto w-full max-w-7xl space-y-4 px-2 pt-4 pb-6">
        <div className="rounded-surface animate-pulse space-y-3 border border-neutral-200 bg-white p-4 max-sm:hidden">
          <div className="flex flex-wrap gap-1.5">
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className={`rounded-compact h-6 w-24 ${softBar}`} />
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }, (_, i) => (
              <div key={i} className="space-y-1.5">
                <div className={`h-3 w-24 ${softBar}`} />
                <div className="rounded-control h-10 bg-neutral-100" />
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-surface h-15 animate-pulse border border-neutral-200 bg-white sm:hidden" />
        <AnalyticsSkeleton />
      </div>
    </div>
  );
}
