export default function DashboardLoading() {
  return (
    <div
      aria-busy="true"
      aria-live="polite"
      className="mx-auto w-[min(100%-2.5rem,1180px)] py-16"
      role="status"
    >
      <span className="sr-only">Loading dashboard…</span>
      <div className="h-4 w-36 animate-pulse rounded bg-violet/15" />
      <div className="mt-4 h-10 max-w-lg animate-pulse rounded-xl bg-violet/10" />
      <div className="mt-3 h-5 max-w-2xl animate-pulse rounded bg-violet/10" />
      <div className="mt-8 h-14 animate-pulse rounded-2xl bg-white" />
      <div className="mt-8 grid gap-5 md:grid-cols-3">
        {[0, 1, 2].map((item) => (
          <div
            className="h-36 animate-pulse rounded-3xl bg-white"
            key={item}
          />
        ))}
      </div>
    </div>
  );
}
