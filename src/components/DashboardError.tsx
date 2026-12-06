"use client";

import Link from "next/link";

interface DashboardErrorProps {
  reset: () => void;
  homeHref: string;
}

export default function DashboardError({
  reset,
  homeHref,
}: DashboardErrorProps) {
  return (
    <section
      aria-labelledby="dashboard-error-heading"
      className="mx-auto my-12 w-[min(100%-2.5rem,760px)] rounded-3xl border border-red-200 bg-white p-7 shadow-sm sm:p-10"
      role="alert"
    >
      <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-violet">
        Dashboard
      </p>
      <h1
        className="mt-3 text-3xl font-extrabold tracking-[-0.04em] text-charcoal"
        id="dashboard-error-heading"
      >
        This page could not be loaded
      </h1>
      <p className="mt-3 text-sm leading-6 text-secondary">
        Please try again. Your account data has not been changed.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <button
          className="inline-flex min-h-11 items-center justify-center rounded-full bg-violet px-5 text-sm font-bold text-white transition-colors hover:bg-[#6247ed]"
          onClick={reset}
          type="button"
        >
          Try again
        </button>
        <Link
          className="inline-flex min-h-11 items-center justify-center rounded-full border border-violet/20 px-5 text-sm font-bold text-violet hover:bg-lavender"
          href={homeHref}
        >
          Dashboard home
        </Link>
      </div>
    </section>
  );
}
