"use client";

import DashboardError from "@/components/DashboardError";

export default function ErrorBoundary({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <DashboardError homeHref="/organizer" reset={reset} />;
}
