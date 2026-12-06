"use client";

import EventPageError from "@/components/EventPageError";

interface EventsErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function EventsError({ reset }: EventsErrorProps) {
  return (
    <EventPageError
      message="We couldn't load the event catalogue. Please try again."
      reset={reset}
      title="Events are temporarily unavailable."
    />
  );
}
