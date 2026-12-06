import Link from "next/link";
import {
  BookingStatus,
  EventStatus,
  UserRole,
} from "@/generated/prisma/enums";
import DashboardLayout from "@/components/DashboardLayout";
import { requireDashboardRole } from "@/lib/dashboard-auth";
import { prisma } from "@/lib/prisma";

export default async function AdminDashboardPage() {
  await requireDashboardRole(UserRole.ADMIN, "/admin");
  const [
    users,
    events,
    pendingEvents,
    approvedEvents,
    rejectedEvents,
    bookings,
    pendingBookings,
    confirmedBookings,
    cancelledBookings,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.event.count(),
    prisma.event.count({ where: { status: EventStatus.PENDING } }),
    prisma.event.count({ where: { status: EventStatus.APPROVED } }),
    prisma.event.count({ where: { status: EventStatus.REJECTED } }),
    prisma.booking.count(),
    prisma.booking.count({ where: { status: BookingStatus.PENDING } }),
    prisma.booking.count({ where: { status: BookingStatus.CONFIRMED } }),
    prisma.booking.count({ where: { status: BookingStatus.CANCELLED } }),
  ]);

  const cards = [
    { label: "Registered users", value: users, href: "/admin/users" },
    { label: "Total events", value: events, href: "/admin/events" },
    {
      label: "Pending events",
      value: pendingEvents,
      href: "/admin/events?status=PENDING",
    },
    { label: "Approved events", value: approvedEvents, href: "/admin/events" },
    { label: "Rejected events", value: rejectedEvents, href: "/admin/events" },
    { label: "Total bookings", value: bookings, href: "/admin/bookings" },
    {
      label: "Pending bookings",
      value: pendingBookings,
      href: "/admin/bookings?status=PENDING",
    },
    {
      label: "Confirmed bookings",
      value: confirmedBookings,
      href: "/admin/bookings?status=CONFIRMED",
    },
  ];

  return (
    <DashboardLayout
      area="admin"
      currentPath="/admin"
      description="Monitor registered accounts, event reviews, and booking activity."
      title="Admin overview"
    >
      <section
        aria-label="Platform statistics"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        {cards.map((card) => (
          <Link
            className="rounded-3xl border border-violet/10 bg-white p-5 shadow-[0_8px_24px_rgba(115,87,255,0.05)] transition-colors hover:border-violet/30"
            href={card.href}
            key={card.label}
          >
            <p className="text-sm font-semibold text-secondary">{card.label}</p>
            <p className="mt-3 text-3xl font-extrabold tracking-[-0.04em] text-charcoal">
              {card.value}
            </p>
          </Link>
        ))}
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        <Link
          className="rounded-3xl bg-charcoal p-6 text-white transition-transform hover:-translate-y-0.5"
          href="/admin/events?status=PENDING"
        >
          <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-lime">
            Event review
          </p>
          <h2 className="mt-3 text-xl font-extrabold">
            {pendingEvents} awaiting approval
          </h2>
          <p className="mt-2 text-sm text-white/70">
            Inspect event details and make approval decisions.
          </p>
        </Link>
        <Link
          className="rounded-3xl bg-white p-6 shadow-[0_8px_24px_rgba(115,87,255,0.05)] transition-transform hover:-translate-y-0.5"
          href="/admin/bookings"
        >
          <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-violet">
            Booking management
          </p>
          <h2 className="mt-3 text-xl font-extrabold text-charcoal">
            {cancelledBookings} cancelled
          </h2>
          <p className="mt-2 text-sm text-secondary">
            Review history and use permitted confirmation or cancellation
            transitions.
          </p>
        </Link>
        <Link
          className="rounded-3xl bg-white p-6 shadow-[0_8px_24px_rgba(115,87,255,0.05)] transition-transform hover:-translate-y-0.5"
          href="/admin/users"
        >
          <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-violet">
            Account directory
          </p>
          <h2 className="mt-3 text-xl font-extrabold text-charcoal">
            Registered users
          </h2>
          <p className="mt-2 text-sm text-secondary">
            View names, email addresses, roles, and registration dates.
          </p>
        </Link>
      </section>
    </DashboardLayout>
  );
}
