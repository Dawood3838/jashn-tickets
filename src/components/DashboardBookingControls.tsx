"use client";

import { BookingStatus } from "@/generated/prisma/enums";
import { useRouter } from "next/navigation";
import { useState } from "react";

interface DashboardBookingControlsProps {
  bookingId: string;
  status: BookingStatus;
}

export default function DashboardBookingControls({
  bookingId,
  status: initialStatus,
}: DashboardBookingControlsProps) {
  const router = useRouter();
  const [status, setStatus] = useState(initialStatus);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");

  async function updateStatus(target: BookingStatus) {
    if (pending) {
      return;
    }

    setPending(true);
    setMessage("");
    try {
      const response = await fetch(`/api/bookings/${bookingId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: target }),
      });
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        setMessage(
          typeof payload === "object" &&
            payload !== null &&
            "error" in payload &&
            typeof payload.error === "string"
            ? payload.error
            : "The booking could not be updated.",
        );
        return;
      }

      if (
        typeof payload !== "object" ||
        payload === null ||
        !("data" in payload) ||
        typeof payload.data !== "object" ||
        payload.data === null ||
        !("status" in payload.data) ||
        (payload.data.status !== BookingStatus.CONFIRMED &&
          payload.data.status !== BookingStatus.CANCELLED)
      ) {
        setMessage("The booking update could not be verified. Refresh the page.");
        return;
      }

      setStatus(payload.data.status);
      setMessage("Booking status updated.");
      router.refresh();
    } catch {
      setMessage("We couldn't reach the booking service. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-2">
      {status === BookingStatus.PENDING ? (
        <button
          className="min-h-10 rounded-full bg-violet px-4 text-xs font-bold text-white hover:bg-[#6247ed] disabled:opacity-50"
          disabled={pending}
          onClick={() => void updateStatus(BookingStatus.CONFIRMED)}
          type="button"
        >
          Confirm booking
        </button>
      ) : null}
      {status === BookingStatus.PENDING ||
      status === BookingStatus.CONFIRMED ? (
        <button
          className="min-h-10 rounded-full border border-red-300 px-4 text-xs font-bold text-red-800 hover:bg-red-50 disabled:opacity-50"
          disabled={pending}
          onClick={() => void updateStatus(BookingStatus.CANCELLED)}
          type="button"
        >
          Cancel booking
        </button>
      ) : null}
      {message ? (
        <p
          className="max-w-56 text-xs font-semibold text-secondary"
          role="status"
        >
          {message}
        </p>
      ) : null}
    </div>
  );
}
