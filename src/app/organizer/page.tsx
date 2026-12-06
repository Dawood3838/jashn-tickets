import Link from "next/link";
import {
  BookingStatus,
  EventStatus,
  UserRole,
} from "@/generated/prisma/enums";
import DashboardLayout from "@/components/DashboardLayout";
import { requireDashboardRole } from "@/lib/dashboard-auth";
import { prisma } from "@/lib/prisma";

function formatDate(value: Date): string {
  return new Intl.DateTimeFormat("en-PK", {
    dateStyle: "medium",
    timeZone: "Asia/Karachi",
  }).format(value);
}

export default async function OrganizerDashboardPage() {
  const user = await requireDashboardRole(UserRole.ORGANIZER, "/organizer");
  const eventWhere = { organizerId: user.id };
  const bookingWhere = { event: { organizerId: user.id } };
  const [
    totalEvents,
    approvedEvents,
    pendingEvents,
    rejectedEvents,
    ticketSummary,
    totalBookings,
    pendingBookings,
    confirmedBookings,
    recentEvents,
  ] = await Promise.all([
    prisma.event.count({ where: eventWhere }),
    prisma.event.count({
      where: { ...eventWhere, status: EventStatus.APPROVED },
    }),
    prisma.event.count({
      where: { ...eventWhere, status: EventStatus.PENDING },
    }),
    prisma.event.count({
      where: { ...eventWhere, status: EventStatus.REJECTED },
    }),
    prisma.ticketType.aggregate({
      where: { event: { organizerId: user.id } },
      _count: { _all: true },
      _sum: { capacity: true, reservedCount: true },
    }),
    prisma.booking.count({ where: bookingWhere }),
    prisma.booking.count({
      where: { ...bookingWhere, status: BookingStatus.PENDING },
    }),
    prisma.booking.count({
      where: { ...bookingWhere, status: BookingStatus.CONFIRMED },
    }),
    prisma.event.findMany({
      where: eventWhere,
      orderBy: { createdAt: "desc" },
      take: 5,
      select: {
        id: true,
        title: true,
        city: true,
        date: true,
        status: true,
      },
    }),
  ]);
  const capacity = ticketSummary._sum.capacity ?? 0;
  const reserved = ticketSummary._sum.reservedCount ?? 0;

  return (
    <DashboardLayout
      area="organizer"
      currentPath="/organizer"
      description="Review your event performance, ticket inventory, and recent activity."
      title="Organizer overview"
    >
      <section
        aria-label="Organizer statistics"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        {[
          { label: "Events created", value: totalEvents },
          { label: "Approved", value: approvedEvents },
          { label: "Pending review", value: pendingEvents },
          { label: "Rejected", value: rejectedEvents },
          { label: "Ticket types", value: ticketSummary._count._all },
          { label: "Tickets reserved", value: reserved },
          { label: "Tickets available", value: Math.max(0, capacity - reserved) },
          { label: "Bookings", value: totalBookings },
        ].map((item) => (
          <div
            className="rounded-3xl border border-violet/10 bg-white p-5 shadow-[0_8px_24px_rgba(115,87,255,0.05)]"
            key={item.label}
          >
            <p className="text-sm font-semibold text-secondary">{item.label}</p>
            <p className="mt-3 text-3xl font-extrabold tracking-[-0.04em] text-charcoal">
              {item.value}
            </p>
          </div>
        ))}
      </section>

      <section className="grid gap-5 lg:grid-cols-[1.4fr_0.8fr]">
        <div className="rounded-3xl border border-violet/10 bg-white p-5 shadow-[0_8px_24px_rgba(115,87,255,0.05)] sm:p-7">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-violet">
                Your catalogue
              </p>
              <h2 className="mt-2 text-2xl font-extrabold text-charcoal">
                Recent events
              </h2>
            </div>
            <Link
              className="text-sm font-extrabold text-violet hover:underline"
              href="/organizer/events"
            >
              Manage events <span aria-hidden="true">↗</span>
            </Link>
          </div>
          {recentEvents.length === 0 ? (
            <p className="mt-5 rounded-2xl bg-lavender p-5 text-sm text-secondary">
              You have not created an event yet.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-border">
              {recentEvents.map((event) => (
                <li
                  className="flex flex-wrap items-center justify-between gap-3 py-4"
                  key={event.id}
                >
                  <div>
                    <p className="font-bold text-charcoal">{event.title}</p>
                    <p className="mt-1 text-sm text-secondary">
                      {formatDate(event.date)} · {event.city}
                    </p>
                  </div>
                  <span className="rounded-full bg-lavender px-3 py-1 text-xs font-extrabold uppercase text-violet">
                    {event.status.toLowerCase()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="space-y-4">
          <Link
            className="block rounded-3xl bg-charcoal p-6 text-white transition-transform hover:-translate-y-0.5"
            href="/organizer/events"
          >
            <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-lime">
              Event management
            </p>
            <h2 className="mt-3 text-xl font-extrabold">Create or update events</h2>
            <p className="mt-2 text-sm text-white/70">
              Manage ticket prices, capacity, and event approval status.
            </p>
          </Link>
          <Link
            className="block rounded-3xl bg-white p-6 shadow-[0_8px_24px_rgba(115,87,255,0.05)] transition-transform hover:-translate-y-0.5"
            href="/organizer/attendees"
          >
            <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-violet">
              Attendance
            </p>
            <h2 className="mt-3 text-xl font-extrabold text-charcoal">
              {totalBookings} bookings
            </h2>
            <p className="mt-2 text-sm text-secondary">
              {pendingBookings} pending · {confirmedBookings} confirmed
            </p>
            <span className="mt-4 inline-block text-sm font-extrabold text-violet">
              View attendees <span aria-hidden="true">↗</span>
            </span>
          </Link>
        </div>
      </section>
    </DashboardLayout>
  );
}
