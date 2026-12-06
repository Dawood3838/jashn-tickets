"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import BookingSummary, {
  type BookingSummaryLine,
} from "@/components/BookingSummary";
import Button from "@/components/Button";
import { calculateBookingPrice } from "@/lib/booking";
import type { TicketSelection } from "@/types/booking";
import type { Event } from "@/types/event";

interface BookingAccount {
  name: string;
  email: string;
  role: string;
}

interface BookingFormProps {
  account: BookingAccount | null;
  event: Event | null;
  initialSelections: readonly TicketSelection[];
  initialError?: string;
  loginHref: string;
}

function formatPrice(currency: string, amount: number): string {
  return `${currency} ${new Intl.NumberFormat("en-PK", {
    maximumFractionDigits: 2,
  }).format(amount)}`;
}

function readApiError(payload: unknown, status: number): string {
  if (status === 401) {
    return "Sign in to a USER account to create a booking.";
  }
  if (status === 403) {
    return "Only USER accounts can create bookings.";
  }
  if (
    typeof payload === "object" &&
    payload !== null &&
    "error" in payload &&
    typeof payload.error === "string"
  ) {
    return payload.error;
  }
  return "We couldn't create the booking. Please try again.";
}

export default function BookingForm({
  account,
  event,
  initialSelections,
  initialError = "",
  loginHref,
}: BookingFormProps) {
  const router = useRouter();
  const [formError, setFormError] = useState(initialError);
  const [requiresSignIn, setRequiresSignIn] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const priceResult =
    event && initialSelections.length > 0
      ? calculateBookingPrice(event, initialSelections)
      : undefined;
  const priceSummary = priceResult?.success ? priceResult.data : undefined;
  const selectedTickets = priceSummary?.selectedTickets ?? [];
  const subtotal = priceSummary?.subtotal ?? 0;
  const summaryLines: BookingSummaryLine[] = event
    ? [
        { label: "Event", value: event.title },
        ...selectedTickets.map((ticket) => ({
          label: `${ticket.quantity} × ${ticket.ticketTypeName}`,
          value: formatPrice(event.currency, ticket.lineTotal),
        })),
      ]
    : [];
  const hasValidSelection =
    event !== null && priceSummary !== undefined && selectedTickets.length > 0;

  async function handleSubmit(submitEvent: FormEvent<HTMLFormElement>) {
    submitEvent.preventDefault();
    if (isSaving) {
      return;
    }

    setFormError("");
    setRequiresSignIn(false);

    if (!event || !hasValidSelection) {
      setFormError("Return to the event page and choose valid tickets first.");
      return;
    }

    setIsSaving(true);
    try {
      const response = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventId: event.id,
          items: initialSelections.map(({ ticketTypeId, quantity }) => ({
            ticketTypeId,
            quantity,
          })),
        }),
      });
      const payload: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        setRequiresSignIn(response.status === 401);
        setFormError(readApiError(payload, response.status));
        return;
      }

      const booking =
        typeof payload === "object" &&
        payload !== null &&
        "data" in payload &&
        typeof payload.data === "object" &&
        payload.data !== null
          ? payload.data
          : null;
      if (
        !booking ||
        !("id" in booking) ||
        typeof booking.id !== "string" ||
        !/^[0-9a-f]{24}$/i.test(booking.id)
      ) {
        setFormError(
          "The booking could not be opened. Check your bookings or contact support.",
        );
        return;
      }

      router.push(
        `/confirmation?bookingId=${encodeURIComponent(booking.id)}`,
      );
    } catch {
      setFormError("We couldn't reach the booking service. Please try again.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="mt-12 grid gap-8 lg:grid-cols-[1fr_0.72fr] lg:items-start">
      <div className="space-y-8">
        <section
          aria-labelledby="customer-information-heading"
          className="rounded-3xl bg-white p-6 shadow-[0_12px_30px_rgba(115,87,255,0.06)] sm:p-8"
        >
          <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-violet">
            Step 01
          </p>
          <h2
            className="mt-3 text-2xl font-extrabold tracking-[-0.04em] text-charcoal"
            id="customer-information-heading"
          >
            Your information
          </h2>
          <p className="mt-2 text-sm text-secondary">
            This booking will be saved to your account.
          </p>

          <form
            className="mt-7 grid gap-5 sm:grid-cols-2"
            noValidate
            onSubmit={handleSubmit}
          >
            <div className="grid gap-2 rounded-2xl bg-lavender p-4 text-sm sm:col-span-2 sm:grid-cols-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.08em] text-secondary">
                  Booking account
                </p>
                <p className="mt-1 font-bold text-charcoal">
                  {account?.name || "Sign in required"}
                </p>
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.08em] text-secondary">
                  Email address
                </p>
                <p className="mt-1 break-all font-semibold text-charcoal">
                  {account?.email || "Sign in to continue"}
                </p>
              </div>
              {account && account.role !== "USER" ? (
                <p className="font-semibold text-red-800 sm:col-span-2">
                  Only USER accounts can create bookings.
                </p>
              ) : null}
              {!account ? (
                <p className="font-semibold text-charcoal sm:col-span-2">
                  <Link
                    className="font-extrabold text-violet hover:underline"
                    href={loginHref}
                  >
                    Sign in to your account
                  </Link>{" "}
                  before booking. You can still submit to receive a sign-in
                  prompt.
                </p>
              ) : null}
            </div>

            {formError ? (
              <p
                className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-800 sm:col-span-2"
                role="alert"
              >
                {formError}{" "}
                {requiresSignIn ? (
                  <Link
                    className="font-extrabold underline"
                    href={loginHref}
                  >
                    Sign in
                  </Link>
                ) : null}
              </p>
            ) : null}
            {!hasValidSelection ? (
              <p className="text-sm text-secondary sm:col-span-2">
                Choose an event and tickets before creating a booking.{" "}
                <Link
                  className="font-bold text-violet hover:underline"
                  href="/events"
                >
                  Browse events
                </Link>
              </p>
            ) : null}

            <div className="sm:col-span-2">
              <Button
                className="w-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet sm:w-auto"
                disabled={!hasValidSelection || isSaving}
                type="submit"
                variant="primary"
              >
                {isSaving ? "Saving booking…" : "Create booking"}
              </Button>
              <p className="mt-3 text-xs leading-5 text-secondary">
                No payment is taken; creating a booking reserves the selected
                tickets.
              </p>
            </div>
          </form>
        </section>

        <section
          aria-labelledby="ticket-summary-heading"
          className="rounded-3xl bg-white p-6 shadow-[0_12px_30px_rgba(115,87,255,0.06)] sm:p-8"
        >
          <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-violet">
            Step 02
          </p>
          <h2
            className="mt-3 text-2xl font-extrabold tracking-[-0.04em] text-charcoal"
            id="ticket-summary-heading"
          >
            Selected tickets
          </h2>
          {event && selectedTickets.length > 0 ? (
            <div className="mt-6 space-y-3">
              <p className="font-bold text-charcoal">{event.title}</p>
              {selectedTickets.map((ticket) => (
                <div
                  className="flex flex-wrap justify-between gap-3 rounded-2xl bg-lavender p-4 text-sm"
                  key={ticket.ticketTypeId}
                >
                  <span className="font-semibold text-charcoal">
                    {ticket.quantity} × {ticket.ticketTypeName}
                  </span>
                  <span className="font-bold text-charcoal">
                    {formatPrice(event.currency, ticket.lineTotal)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-6 rounded-2xl border border-dashed border-violet/25 bg-lavender p-8 text-center">
              <p className="text-sm font-bold text-charcoal">
                No tickets selected yet.
              </p>
              <Link
                className="mt-3 inline-block text-sm font-extrabold text-violet hover:underline"
                href="/events"
              >
                Browse events <span aria-hidden="true">↗</span>
              </Link>
            </div>
          )}
        </section>
      </div>

      <div className="lg:sticky lg:top-28">
        <BookingSummary
          heading="Order summary"
          lines={summaryLines}
          serviceFee="None"
          subtotal={formatPrice(event?.currency ?? "PKR", subtotal)}
          total={formatPrice(event?.currency ?? "PKR", subtotal)}
        />
        <p className="mt-3 text-center text-xs leading-5 text-secondary">
          No taxes, fees, or payment processing are included.
        </p>
      </div>
    </div>
  );
}
