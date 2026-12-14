/**
 * Shown the moment a product listing (search results, a category) is opened, while the server
 * prepares it: the page changes on the first tap instead of seeming to ignore it.
 */
export function ListingSkeleton() {
  return (
    <div className="container-x py-6" role="status" aria-label="Loading products">
      <div className="mb-6 h-5 w-40 animate-pulse rounded-full bg-well" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[300px_1fr]">
        <div className="hidden h-[520px] animate-pulse rounded-3xl bg-well lg:block" />
        <div className="min-w-0">
          <div className="mb-4 h-9 w-64 max-w-full animate-pulse rounded-xl bg-well" />
          <div className="mb-6 h-[72px] animate-pulse rounded-2xl bg-well" />
          <div className="grid grid-cols-2 gap-3 sm:gap-6 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="rounded-3xl border border-line p-3">
                <div className="aspect-square animate-pulse rounded-2xl bg-well" />
                <div className="mt-3 h-4 w-11/12 animate-pulse rounded-full bg-well" />
                <div className="mt-2 h-4 w-2/3 animate-pulse rounded-full bg-well" />
                <div className="mt-4 h-9 animate-pulse rounded-full bg-well" />
              </div>
            ))}
          </div>
        </div>
      </div>
      <span className="sr-only">Loading products…</span>
    </div>
  );
}
