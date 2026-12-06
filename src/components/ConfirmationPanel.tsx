"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import BookingSummary, {
  type BookingSummaryLine,
} from "@/components/BookingSummary";
import type {
  BookingConfirmationData,
  BookingStatus,
} from "@/types/booking";

interface BookingAccount {
  name: string;
  email: string;
}

export interface ConfirmationPanelProps {
  bookingId: string | null;
  account: BookingAccount | null;
  bookingIdError?: string;
  loginHref: string;
}

type ConfirmationPanelState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; confirmation: BookingConfirmationData };

interface SavedBooking {
  id: string;
  reference: string;
  status: "PENDING" | "CONFIRMED" | "CANCELLED";
  total: number;
  createdAt: string;
  event: {
    id: string;
    title: string;
    date: string;
    venue: string;
    city: string;
  };
  bookingItems: {
    quantity: number;
    unitPrice: number;
    ticketType: { id: string; name: string };
  }[];
}

const statusClasses: Record<BookingStatus, string> = {
  pending: "bg-lavender text-violet",
  confirmed: "bg-lime text-charcoal",
  cancelled: "bg-charcoal/10 text-charcoal",
};

const savedStatuses = new Set(["PENDING", "CONFIRMED", "CANCELLED"]);
const bookingReferencePattern = /^JAS-[0-9A-F]{24}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isSavedBooking(value: unknown): value is SavedBooking {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    !/^[0-9a-f]{24}$/i.test(value.id) ||
    typeof value.reference !== "string" ||
    !bookingReferencePattern.test(value.reference) ||
    typeof value.status !== "string" ||
    !savedStatuses.has(value.status) ||
    typeof value.total !== "number" ||
    !Number.isSafeInteger(value.total) ||
    value.total < 0 ||
    typeof value.createdAt !== "string" ||
    !isRecord(value.event) ||
    typeof value.event.id !== "string" ||
    typeof value.event.title !== "string" ||
    typeof value.event.date !== "string" ||
    typeof value.event.venue !== "string" ||
    typeof value.event.city !== "string" ||
    !Array.isArray(value.bookingItems)
  ) {
    return false;
  }

  return value.bookingItems.every(
    (item) =>
      isRecord(item) &&
      typeof item.quantity === "number" &&
      Number.isSafeInteger(item.quantity) &&
      item.quantity > 0 &&
      typeof item.unitPrice === "number" &&
      Number.isSafeInteger(item.unitPrice) &&
      item.unitPrice >= 0 &&
      isRecord(item.ticketType) &&
      typeof item.ticketType.id === "string" &&
      typeof item.ticketType.name === "string",
  );
}

function toConfirmationData(
  booking: SavedBooking,
  account: BookingAccount,
): BookingConfirmationData {
  const selectedTickets = booking.bookingItems.map((item) => ({
    ticketTypeId: item.ticketType.id,
    ticketTypeName: item.ticketType.name,
    quantity: item.quantity,
    unitPrice: item.unitPrice,
    lineTotal: item.unitPrice * item.quantity,
  }));
  const status: Record<SavedBooking["status"], BookingStatus> = {
    PENDING: "pending",
    CONFIRMED: "confirmed",
    CANCELLED: "cancelled",
  };

  return {
    reference: booking.reference,
    event: {
      id: booking.event.id,
      title: booking.event.title,
      date: booking.event.date,
      time: formatEventTime(booking.event.date),
      venue: booking.event.venue,
      city: booking.event.city,
    },
    customer: account,
    priceBreakdown: {
      selectedTickets,
      subtotal: booking.total,
      total: booking.total,
      currency: "PKR",
    },
    status: status[booking.status],
    createdAt: booking.createdAt,
  };
}

function formatPrice(currency: string, amount: number): string {
  return `${currency} ${new Intl.NumberFormat("en-PK", {
    maximumFractionDigits: 2,
  }).format(amount)}`;
}

function formatEventDate(dateValue: string): string {
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) {
    return dateValue;
  }

  return new Intl.DateTimeFormat("en-PK", {
    dateStyle: "long",
    timeZone: "Asia/Karachi",
  }).format(date);
}

function formatEventTime(dateValue: string): string {
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return new Intl.DateTimeFormat("en-PK", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Karachi",
  }).format(date);
}

function formatCreatedAt(dateValue: string): string {
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) {
    return dateValue;
  }

  return new Intl.DateTimeFormat("en-PK", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export default function ConfirmationPanel({
  bookingId,
  account,
  bookingIdError,
  loginHref,
}: ConfirmationPanelProps) {
  const [state, setState] = useState<ConfirmationPanelState>(() =>
    bookingId && account
      ? { kind: "loading" }
      : {
          kind: "error",
          message:
            bookingIdError ??
            (bookingId
              ? "Sign in to the USER account that created this booking."
              : "A valid booking identifier is required."),
        },
  );
  const [isCancelling, setIsCancelling] = useState(false);
  const [cancelError, setCancelError] = useState("");

  useEffect(() => {
    if (bookingId === null || account === null) {
      return;
    }

    const bookingAccount = account;
    let active = true;

    async function loadBooking() {
      try {
        const response = await fetch(`/api/bookings/${bookingId}`, {
          cache: "no-store",
        });
        if (!active) {
          return;
        }
        if (!response.ok) {
          setState({
            kind: "error",
            message:
              response.status === 401
                ? "Sign in to the USER account that created this booking."
                : "This booking could not be found or you do not have permission to view it.",
          });
          return;
        }

        const payload: unknown = await response.json();
        if (!active) {
          return;
        }
        if (!isRecord(payload) || !isSavedBooking(payload.data)) {
          setState({
            kind: "error",
            message: "The booking service returned invalid booking details.",
          });
          return;
        }
        setState({
          kind: "ready",
          confirmation: toConfirmationData(payload.data, bookingAccount),
        });
      } catch {
        if (active) {
          setState({
            kind: "error",
            message: "We couldn't load this booking. Please try again.",
          });
        }
      }
    }

    void loadBooking();
    return () => {
      active = false;
    };
  }, [account, bookingId]);

  async function cancelBooking(): Promise<void> {
    if (
      state.kind !== "ready" ||
      state.confirmation.status === "cancelled" ||
      !bookingId ||
      !account ||
      isCancelling
    ) {
      return;
    }

    setCancelError("");
    setIsCancelling(true);
    try {
      const response = await fetch(`/api/bookings/${bookingId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "CANCELLED" }),
      });
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        setCancelError(
          isRecord(payload) && typeof payload.error === "string"
            ? payload.error
            : "This booking could not be cancelled. Please try again.",
        );
        return;
      }

      if (
        !isRecord(payload) ||
        !isSavedBooking(payload.data) ||
        payload.data.status !== "CANCELLED"
      ) {
        setCancelError(
          "The cancellation could not be verified. Refresh the booking before retrying.",
        );
        return;
      }

      setState({
        kind: "ready",
        confirmation: toConfirmationData(payload.data, account),
      });
    } catch {
      setCancelError("We couldn't reach the booking service. Please try again.");
    } finally {
      setIsCancelling(false);
    }
  }

  if (state.kind === "loading") {
    return (
      <section
        aria-live="polite"
        className="rounded-[2rem] bg-white p-8 text-center text-sm font-semibold text-secondary shadow-[0_18px_45px_rgba(115,87,255,0.1)]"
        role="status"
      >
        Looking up your booking…
      </section>
    );
  }

  if (state.kind === "error") {
    return (
      <section
        aria-labelledby="confirmation-error-heading"
        className="rounded-[2rem] bg-white p-6 shadow-[0_18px_45px_rgba(115,87,255,0.1)] sm:p-10"
        role="alert"
      >
        <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-violet">
          Booking lookup
        </p>
        <h2
          className="mt-3 text-2xl font-extrabold tracking-[-0.04em] text-charcoal"
          id="confirmation-error-heading"
        >
          Booking details are unavailable
        </h2>
        <p className="mt-3 text-sm leading-6 text-secondary">{state.message}</p>
        {bookingId &&
        (!account || state.message.startsWith("Sign in to the USER account")) ? (
          <Link
            className="mt-5 inline-flex min-h-11 items-center rounded-full border border-violet/20 px-5 text-sm font-bold text-violet transition-colors hover:bg-lavender"
            href={loginHref}
          >
            Sign in to your account
          </Link>
        ) : null}
        <Link
          className="mt-6 inline-flex min-h-11 items-center rounded-full bg-violet px-5 text-sm font-bold text-white transition-colors hover:bg-[#6247ed] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet"
          href="/events"
        >
          Browse events
        </Link>
      </section>
    );
  }

  const { confirmation } = state;
  const ticketLines: BookingSummaryLine[] =
    confirmation.priceBreakdown.selectedTickets.map((ticket) => ({
      label: `${ticket.ticketTypeName} · ${ticket.quantity} × ${formatPrice(
        confirmation.priceBreakdown.currency,
        ticket.unitPrice,
      )}`,
      value: formatPrice(
        confirmation.priceBreakdown.currency,
        ticket.lineTotal,
      ),
    }));

  return (
    <section
      aria-labelledby="confirmation-panel-heading"
      className="rounded-[2rem] bg-white p-6 shadow-[0_18px_45px_rgba(115,87,255,0.1)] sm:p-10"
    >
      <header className="flex flex-col gap-5 border-b border-border pb-7 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-violet">
            Saved booking
          </p>
          <h2
            className="mt-2 text-2xl font-extrabold tracking-[-0.04em] text-charcoal"
            id="confirmation-panel-heading"
          >
            Booking details
          </h2>
          <p className="mt-2 text-sm leading-6 text-secondary">
            This page shows the saved booking and its current status. Payment
            is not taken here.
          </p>
        </div>
        <div className="rounded-2xl bg-lavender px-4 py-3 sm:max-w-72 sm:text-right">
          <span className="block text-xs font-bold text-secondary">
            Booking reference
          </span>
          <strong className="mt-1 block break-all font-mono text-sm text-violet">
            {confirmation.reference}
          </strong>
        </div>
      </header>

      <dl className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-border p-4">
          <dt className="text-xs font-bold uppercase tracking-[0.1em] text-secondary">
            Status
          </dt>
          <dd className="mt-2">
            <span
              className={`inline-flex rounded-full px-3 py-1 text-xs font-extrabold uppercase tracking-[0.08em] ${statusClasses[confirmation.status]}`}
            >
              {confirmation.status}
            </span>
          </dd>
        </div>
        <div className="rounded-2xl border border-border p-4">
          <dt className="text-xs font-bold uppercase tracking-[0.1em] text-secondary">
            Created
          </dt>
          <dd className="mt-2 text-sm font-bold text-charcoal">
            {formatCreatedAt(confirmation.createdAt)}
          </dd>
        </div>
      </dl>

      <div className="mt-6 grid gap-6 sm:grid-cols-2">
        <section
          aria-labelledby="confirmation-event-heading"
          className="rounded-2xl bg-lavender/60 p-5"
        >
          <h3
            className="text-lg font-extrabold text-charcoal"
            id="confirmation-event-heading"
          >
            Event
          </h3>
          {confirmation.event ? (
            <dl className="mt-4 space-y-3 text-sm">
              <div>
                <dt className="text-xs font-bold uppercase tracking-[0.08em] text-secondary">
                  Title
                </dt>
                <dd className="mt-1 font-bold text-charcoal">
                  {confirmation.event.title}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-bold uppercase tracking-[0.08em] text-secondary">
                  Date and time
                </dt>
                <dd className="mt-1 font-semibold text-charcoal">
                  {formatEventDate(confirmation.event.date)}
                  {confirmation.event.time
                    ? ` · ${confirmation.event.time}`
                    : ""}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-bold uppercase tracking-[0.08em] text-secondary">
                  Venue
                </dt>
                <dd className="mt-1 font-semibold text-charcoal">
                  {confirmation.event.venue}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-bold uppercase tracking-[0.08em] text-secondary">
                  City
                </dt>
                <dd className="mt-1 font-semibold text-charcoal">
                  {confirmation.event.city}
                </dd>
              </div>
            </dl>
          ) : (
            <p className="mt-3 text-sm leading-6 text-secondary">
              Event details are unavailable. The saved customer, ticket, and
              price information is still shown below.
            </p>
          )}
        </section>

        <section
          aria-labelledby="confirmation-customer-heading"
          className="rounded-2xl border border-border p-5"
        >
          <h3
            className="text-lg font-extrabold text-charcoal"
            id="confirmation-customer-heading"
          >
            Customer
          </h3>
          <dl className="mt-4 space-y-3 text-sm">
            <div>
              <dt className="text-xs font-bold uppercase tracking-[0.08em] text-secondary">
                Name
              </dt>
              <dd className="mt-1 font-semibold text-charcoal">
                {confirmation.customer.name}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-[0.08em] text-secondary">
                Email
              </dt>
              <dd className="mt-1 break-all font-semibold text-charcoal">
                {confirmation.customer.email}
              </dd>
            </div>
            {confirmation.customer.phone ? (
              <div>
                <dt className="text-xs font-bold uppercase tracking-[0.08em] text-secondary">
                  Phone
                </dt>
                <dd className="mt-1 font-semibold text-charcoal">
                  {confirmation.customer.phone}
                </dd>
              </div>
            ) : null}
          </dl>
        </section>
      </div>

      <section
        aria-labelledby="confirmation-tickets-heading"
        className="mt-6"
      >
        <h3
          className="text-lg font-extrabold text-charcoal"
          id="confirmation-tickets-heading"
        >
          Selected tickets
        </h3>
        <div className="mt-3 space-y-3">
          {confirmation.priceBreakdown.selectedTickets.map((ticket) => (
            <div
              className="flex flex-col gap-2 rounded-2xl border border-border p-4 sm:flex-row sm:items-center sm:justify-between"
              key={ticket.ticketTypeId}
            >
              <div>
                <p className="font-bold text-charcoal">
                  {ticket.ticketTypeName} × {ticket.quantity}
                </p>
                <p className="mt-1 text-sm text-secondary">
                  Unit price:{" "}
                  {formatPrice(
                    confirmation.priceBreakdown.currency,
                    ticket.unitPrice,
                  )}
                </p>
              </div>
              <p className="text-sm font-extrabold text-charcoal">
                Line total:{" "}
                {formatPrice(
                  confirmation.priceBreakdown.currency,
                  ticket.lineTotal,
                )}
              </p>
            </div>
          ))}
        </div>
      </section>

      <div className="mt-6">
        <BookingSummary
          heading="Price breakdown"
          lines={ticketLines}
          serviceFee="None"
          subtotal={formatPrice(
            confirmation.priceBreakdown.currency,
            confirmation.priceBreakdown.subtotal,
          )}
          total={formatPrice(
            confirmation.priceBreakdown.currency,
            confirmation.priceBreakdown.total,
          )}
        />
      </div>

      <p className="mt-6 rounded-2xl border border-violet/10 bg-lavender p-4 text-sm leading-6 text-charcoal">
        No payment has been taken. The selected ticket inventory is reserved
        while this booking is active; cancelling it releases those tickets.
      </p>
      {confirmation.status !== "cancelled" ? (
        <div className="mt-5">
          {cancelError ? (
            <p className="mb-3 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-800" role="alert">
              {cancelError}
            </p>
          ) : null}
          <button
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-red-300 px-5 text-sm font-bold text-red-800 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
            disabled={isCancelling}
            onClick={() => void cancelBooking()}
            type="button"
          >
            {isCancelling ? "Cancelling…" : "Cancel booking"}
          </button>
        </div>
      ) : (
        <p className="mt-5 rounded-xl bg-lavender p-3 text-sm font-semibold text-charcoal" role="status">
          This booking is cancelled and its reserved tickets have been released.
        </p>
      )}
    </section>
  );
}
