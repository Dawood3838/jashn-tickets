"use client";

import Link from "next/link";

interface EventPageErrorProps {
  title: string;
  message: string;
  reset: () => void;
}

export default function EventPageError({
  title,
  message,
  reset,
}: EventPageErrorProps) {
  return (
    <section className="bg-white px-5 py-16">
      <div
        className="mx-auto max-w-2xl rounded-3xl border border-violet/15 bg-lavender p-8 text-center sm:p-12"
        role="alert"
      >
        <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-violet">
          Event pages
        </p>
        <h1 className="mt-4 text-3xl font-extrabold tracking-[-0.04em] text-charcoal">
          {title}
        </h1>
        <p className="mt-3 text-sm leading-6 text-secondary">{message}</p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <button
            className="inline-flex min-h-11 items-center justify-center rounded-full bg-violet px-5 text-sm font-extrabold text-white transition-colors hover:bg-[#6247ed]"
            onClick={reset}
            type="button"
          >
            Try again
          </button>
          <Link
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-violet/20 px-5 text-sm font-bold text-violet transition-colors hover:bg-white"
            href="/events"
          >
            Browse events
          </Link>
        </div>
      </div>
    </section>
  );
}
