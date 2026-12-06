export default function EventDetailsLoading() {
  return (
    <div className="bg-white" aria-busy="true" aria-label="Loading event">
      <div className="mx-auto w-[min(100%-2.5rem,1180px)] py-10 sm:py-16">
        <div className="h-5 w-32 animate-pulse rounded-full bg-lavender" />
        <div className="mt-8 grid gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-start lg:gap-16">
          <div>
            <div className="h-64 animate-pulse rounded-[2rem] bg-violet/10 sm:h-80" />
            <div className="mt-10 h-12 w-4/5 animate-pulse rounded-2xl bg-lavender" />
            <div className="mt-5 h-24 animate-pulse rounded-2xl bg-lavender" />
            <div className="mt-8 h-40 animate-pulse rounded-3xl bg-lavender" />
          </div>
          <div className="h-[30rem] animate-pulse rounded-3xl bg-lavender" />
        </div>
      </div>
    </div>
  );
}
