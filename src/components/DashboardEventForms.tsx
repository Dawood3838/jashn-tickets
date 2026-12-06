"use client";

import { useActionState, useState } from "react";
import {
  createEventAction,
  deleteEventAction,
  updateEventAction,
  type EventActionResult,
} from "@/app/actions/events";
import { EventStatus } from "@/generated/prisma/enums";
import type { ChangeEvent, FormEvent, ReactNode } from "react";

interface TicketTypeValue {
  id?: string;
  name: string;
  price: number;
  capacity: number;
}

interface ManagedEvent {
  id: string;
  title: string;
  description: string;
  category: string;
  date: string;
  venue: string;
  city: string;
  ticketTypes: TicketTypeValue[];
}

const initialResult: EventActionResult = { success: false, message: "" };

async function createAction(
  _previous: EventActionResult,
  formData: FormData,
): Promise<EventActionResult> {
  return createEventAction(formData);
}

async function updateAction(
  _previous: EventActionResult,
  formData: FormData,
): Promise<EventActionResult> {
  return updateEventAction(formData);
}

async function deleteAction(
  _previous: EventActionResult,
  formData: FormData,
): Promise<EventActionResult> {
  return deleteEventAction(formData);
}

function fieldClassName(): string {
  return "min-h-11 w-full rounded-xl border border-border bg-white px-3 py-2 text-sm font-normal text-charcoal outline-none focus:border-violet";
}

function FormField({
  label,
  name,
  defaultValue,
  required = true,
  multiline = false,
  type = "text",
}: {
  label: string;
  name: string;
  defaultValue?: string;
  required?: boolean;
  multiline?: boolean;
  type?: string;
}) {
  return (
    <label className="grid gap-2 text-sm font-bold text-charcoal">
      {label}
      {multiline ? (
        <textarea
          className={`${fieldClassName()} min-h-28 resize-y`}
          defaultValue={defaultValue}
          maxLength={10000}
          name={name}
          required={required}
          rows={4}
        />
      ) : (
        <input
          className={fieldClassName()}
          defaultValue={defaultValue}
          maxLength={name === "title" ? 200 : undefined}
          name={name}
          required={required}
          type={type}
        />
      )}
    </label>
  );
}

function TicketTypeEditor({
  initial,
}: {
  initial: readonly TicketTypeValue[];
}) {
  const [tickets, setTickets] = useState(
    initial.map((ticket, index) => ({
      ...ticket,
      key: ticket.id ?? `new-ticket-${index}`,
    })),
  );

  function updateTicket(
    index: number,
    field: "name" | "price" | "capacity",
    value: string,
  ) {
    setTickets((current) =>
      current.map((ticket, ticketIndex) =>
        ticketIndex === index
          ? {
              ...ticket,
              [field]:
                field === "name"
                  ? value
                  : value === ""
                    ? 0
                    : Number(value),
            }
          : ticket,
      ),
    );
  }

  function addTicket() {
    if (tickets.length >= 20) {
      return;
    }
    setTickets((current) => [
      ...current,
      {
        key: `new-ticket-${Date.now()}-${current.length}`,
        name: "",
        price: 0,
        capacity: 1,
      },
    ]);
  }

  function removeNewTicket(index: number) {
    setTickets((current) =>
      current.filter((ticket, ticketIndex) => ticketIndex !== index),
    );
  }

  const serializedTickets = tickets.map((ticket) => ({
    ...(ticket.id ? { id: ticket.id } : {}),
    name: ticket.name,
    price: ticket.price,
    capacity: ticket.capacity,
  }));

  return (
    <fieldset className="rounded-2xl border border-violet/15 p-4 sm:p-5">
      <legend className="px-2 text-sm font-extrabold text-charcoal">
        Ticket types
      </legend>
      <input
        name="ticketTypes"
        type="hidden"
        value={JSON.stringify(serializedTickets)}
      />
      <div className="space-y-4">
        {tickets.map((ticket, index) => (
          <div
            className="grid gap-3 rounded-xl bg-lavender/60 p-3 sm:grid-cols-[1.4fr_1fr_1fr_auto]"
            key={ticket.key}
          >
            <label className="grid gap-1 text-xs font-bold text-secondary">
              Ticket name
              <input
                className={fieldClassName()}
                maxLength={100}
                onChange={(event) =>
                  updateTicket(index, "name", event.target.value)
                }
                required
                value={ticket.name}
              />
            </label>
            <label className="grid gap-1 text-xs font-bold text-secondary">
              Price (PKR)
              <input
                className={fieldClassName()}
                min={0}
                onChange={(event) =>
                  updateTicket(index, "price", event.target.value)
                }
                required
                type="number"
                value={ticket.price}
              />
            </label>
            <label className="grid gap-1 text-xs font-bold text-secondary">
              Capacity
              <input
                className={fieldClassName()}
                min={1}
                onChange={(event) =>
                  updateTicket(index, "capacity", event.target.value)
                }
                required
                type="number"
                value={ticket.capacity}
              />
            </label>
            {ticket.id ? (
              <span className="self-end pb-3 text-xs font-semibold text-secondary">
                Existing
              </span>
            ) : (
              <button
                className="min-h-11 self-end rounded-full px-3 text-xs font-bold text-red-700 hover:bg-red-50"
                onClick={() => removeNewTicket(index)}
                type="button"
              >
                Remove
              </button>
            )}
          </div>
        ))}
      </div>
      <button
        className="mt-4 rounded-full border border-violet/20 px-4 py-2 text-sm font-bold text-violet hover:bg-lavender disabled:cursor-not-allowed disabled:opacity-50"
        disabled={tickets.length >= 20}
        onClick={addTicket}
        type="button"
      >
        Add ticket type
      </button>
    </fieldset>
  );
}

function EventFields({
  event,
  ticketTypes,
}: {
  event?: ManagedEvent;
  ticketTypes: readonly TicketTypeValue[];
}) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField defaultValue={event?.title} label="Event title" name="title" />
        <FormField
          defaultValue={event?.category}
          label="Category"
          name="category"
        />
        {event ? (
          <EventDateField key={event.id} value={event.date} />
        ) : (
          <FormField label="Event date" name="date" type="date" />
        )}
        <FormField defaultValue={event?.venue} label="Venue" name="venue" />
        <FormField defaultValue={event?.city} label="City" name="city" />
      </div>
      <FormField
        defaultValue={event?.description}
        label="Description"
        multiline
        name="description"
      />
      <TicketTypeEditor initial={ticketTypes} />
    </>
  );
}

function toPakistanDateTime(value: string): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Karachi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(value));
  const values = Object.fromEntries(
    parts.map(({ type, value: partValue }) => [type, partValue]),
  );
  return `${values.year}-${values.month}-${values.day}T${values.hour}:${values.minute}`;
}

function EventDateField({ value }: { value: string }) {
  const [dateTime, setDateTime] = useState(() => toPakistanDateTime(value));
  const date = `${dateTime}:00+05:00`;

  function updateDateTime(event: ChangeEvent<HTMLInputElement>) {
    setDateTime(event.target.value);
  }

  return (
    <label className="grid gap-2 text-sm font-bold text-charcoal">
      Event date and time (Pakistan time)
      <input
        className={fieldClassName()}
        onChange={updateDateTime}
        required
        type="datetime-local"
        value={dateTime}
      />
      <input name="date" type="hidden" value={date} />
    </label>
  );
}

function ActionMessage({ result }: { result: EventActionResult }) {
  if (!result.message) {
    return null;
  }

  return (
    <p
      className={`rounded-xl p-3 text-sm font-semibold ${
        result.success ? "bg-lime/40 text-charcoal" : "bg-red-50 text-red-800"
      }`}
      role={result.success ? "status" : "alert"}
    >
      {result.message}
    </p>
  );
}

function SubmitButton({
  pending,
  children,
}: {
  pending: boolean;
  children: ReactNode;
}) {
  return (
    <button
      className="inline-flex min-h-11 items-center justify-center rounded-full bg-violet px-5 text-sm font-bold text-white transition-colors hover:bg-[#6247ed] disabled:cursor-not-allowed disabled:opacity-50"
      disabled={pending}
      type="submit"
    >
      {pending ? "Saving…" : children}
    </button>
  );
}

export function EventCreateForm() {
  const [result, formAction, pending] = useActionState(
    createAction,
    initialResult,
  );

  return (
    <form action={formAction} className="space-y-5">
      <EventFields
        ticketTypes={[{ name: "General", price: 0, capacity: 1 }]}
      />
      <ActionMessage result={result} />
      <SubmitButton pending={pending}>Submit event for review</SubmitButton>
      <p className="text-xs leading-5 text-secondary">
        New events are always submitted as pending and cannot be published
        until approved.
      </p>
    </form>
  );
}

export function EventEditForm({ event }: { event: ManagedEvent }) {
  const [result, formAction, pending] = useActionState(
    updateAction,
    initialResult,
  );

  return (
    <details className="mt-5 rounded-2xl border border-border bg-white p-4">
      <summary className="cursor-pointer text-sm font-extrabold text-violet">
        Edit event and ticket details
      </summary>
      <form action={formAction} className="mt-5 space-y-5">
        <input name="eventId" type="hidden" value={event.id} />
        <EventFields event={event} ticketTypes={event.ticketTypes} />
        <ActionMessage result={result} />
        <SubmitButton pending={pending}>Save changes</SubmitButton>
      </form>
    </details>
  );
}

export function EventDeleteForm({ eventId }: { eventId: string }) {
  const [result, formAction, pending] = useActionState(
    deleteAction,
    initialResult,
  );

  function confirmDelete(event: FormEvent<HTMLFormElement>) {
    if (!window.confirm("Delete this event? Events with booking history cannot be deleted.")) {
      event.preventDefault();
    }
  }

  return (
    <form action={formAction} className="mt-4 space-y-3" onSubmit={confirmDelete}>
      <input name="eventId" type="hidden" value={eventId} />
      <ActionMessage result={result} />
      <button
        className="rounded-full border border-red-300 px-4 py-2 text-sm font-bold text-red-800 hover:bg-red-50 disabled:opacity-50"
        disabled={pending}
        type="submit"
      >
        {pending ? "Deleting…" : "Delete event"}
      </button>
    </form>
  );
}

export function EventApprovalControls({
  eventId,
  status,
}: {
  eventId: string;
  status: EventStatus;
}) {
  const [result, formAction, pending] = useActionState(
    updateAction,
    initialResult,
  );

  if (status !== EventStatus.PENDING) {
    return null;
  }

  return (
    <div className="mt-4 space-y-3 rounded-2xl bg-lavender/60 p-4">
      <p className="text-xs font-extrabold uppercase tracking-[0.12em] text-secondary">
        Review decision
      </p>
      <form action={formAction} className="flex flex-wrap gap-2">
        <input name="eventId" type="hidden" value={eventId} />
        <button
          className="min-h-10 rounded-full bg-violet px-4 text-sm font-bold text-white hover:bg-[#6247ed] disabled:opacity-50"
          disabled={pending}
          name="status"
          type="submit"
          value={EventStatus.APPROVED}
        >
          Approve
        </button>
        <button
          className="min-h-10 rounded-full border border-red-300 px-4 text-sm font-bold text-red-800 hover:bg-red-50 disabled:opacity-50"
          disabled={pending}
          name="status"
          type="submit"
          value={EventStatus.REJECTED}
        >
          Reject
        </button>
      </form>
      <ActionMessage result={result} />
    </div>
  );
}
