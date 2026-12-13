export function RouteLoadingSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading page"
      className="min-h-screen bg-[#FFF8EF] dark:bg-[#111214] px-4 sm:px-6 py-8"
    >
      <div className="max-w-6xl mx-auto space-y-6 animate-pulse">
        <div className="h-12 w-full rounded-2xl bg-[#EFE6D8] dark:bg-[#1D1F25]" />
        <div className="h-44 w-full rounded-3xl bg-[#EFE6D8] dark:bg-[#1D1F25]" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="h-32 rounded-2xl bg-[#EFE6D8] dark:bg-[#1D1F25]" />
          <div className="h-32 rounded-2xl bg-[#EFE6D8] dark:bg-[#1D1F25]" />
          <div className="h-32 rounded-2xl bg-[#EFE6D8] dark:bg-[#1D1F25] hidden lg:block" />
        </div>
      </div>
    </div>
  );
}
