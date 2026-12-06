"use client";

import EventPageError from "@/components/EventPageError";

interface EventDetailsErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function EventDetailsError({ reset }: EventDetailsErrorProps) {
  return (
    <EventPageError
      message="We couldn't load this event. Please try again or return to the catalogue."
      reset={reset}
      title="This event is temporarily unavailable."
    />
  );
}
