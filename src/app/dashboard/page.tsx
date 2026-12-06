import Link from "next/link";
import { UserRole } from "@/generated/prisma/enums";
import DashboardLayout from "@/components/DashboardLayout";
import { requireDashboardRole } from "@/lib/dashboard-auth";
import { prisma } from "@/lib/prisma";

const userBookingSelect = {
  id: true,
  reference: true,
  status: true,
  total: true,
  event: {
    select: {
      title: true,
      date: true,
      venue: true,
    },
  },
} as const;

function formatPrice(amount: number): string {
  return `PKR ${new Intl.NumberFormat("en-PK").format(amount)}`;
}

function formatDate(value: Date): string {
  return new Intl.DateTimeFormat("en-PK", {
    dateStyle: "medium",
    timeZone: "Asia/Karachi",
  }).format(value);
}

export default async function UserDashboardPage() {
  const user = await requireDashboardRole(UserRole.USER, "/dashboard");
  const where = { userId: user.id };
  const [profile, total, pending, confirmed, cancelled, recentBookings] =
    await Promise.all([
      prisma.user.findUnique({
        where: { id: user.id },
        select: { name: true },
      }),
      prisma.booking.count({ where }),
      prisma.booking.count({ where: { ...where, status: "PENDING" } }),
      prisma.booking.count({ where: { ...where, status: "CONFIRMED" } }),
      prisma.booking.count({ where: { ...where, status: "CANCELLED" } }),
      prisma.booking.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: 5,
        select: userBookingSelect,
      }),
    ]);

  return (
    <DashboardLayout
      area="user"
      currentPath="/dashboard"
      description="Keep track of your bookings and account details."
      title={`Welcome${profile?.name ? `, ${profile.name}` : ""}.`}
    >
      <section
        aria-label="Booking summary"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        {[
          { label: "Total bookings", value: total, href: "/dashboard/bookings" },
          { label: "Pending", value: pending, href: "/dashboard/bookings" },
          {
            label: "Confirmed",
            value: confirmed,
            href: "/dashboard/bookings",
          },
          {
            label: "Cancelled",
            value: cancelled,
            href: "/dashboard/bookings",
          },
        ].map((item) => (
          <Link
            className="rounded-3xl border border-violet/10 bg-white p-5 shadow-[0_8px_24px_rgba(115,87,255,0.05)] transition-colors hover:border-violet/30"
            href={item.href}
            key={item.label}
          >
            <p className="text-sm font-semibold text-secondary">{item.label}</p>
            <p className="mt-3 text-3xl font-extrabold tracking-[-0.04em] text-charcoal">
              {item.value}
            </p>
          </Link>
        ))}
      </section>

      <section className="rounded-3xl border border-violet/10 bg-white p-5 shadow-[0_8px_24px_rgba(115,87,255,0.05)] sm:p-7">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-violet">
              Your activity
            </p>
            <h2 className="mt-2 text-2xl font-extrabold tracking-[-0.04em] text-charcoal">
              Recent bookings
            </h2>
          </div>
          <Link
            className="text-sm font-extrabold text-violet hover:underline"
            href="/dashboard/bookings"
          >
            Booking history <span aria-hidden="true">↗</span>
          </Link>
        </div>

        {recentBookings.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-violet/25 bg-lavender/60 p-7 text-center">
            <h3 className="font-extrabold text-charcoal">
              No bookings yet
            </h3>
            <p className="mt-2 text-sm text-secondary">
              When you book tickets, they will appear here.
            </p>
            <Link
              className="mt-4 inline-flex min-h-11 items-center rounded-full bg-violet px-5 text-sm font-bold text-white hover:bg-[#6247ed]"
              href="/events"
            >
              Explore events
            </Link>
          </div>
        ) : (
          <ul className="mt-5 divide-y divide-border">
            {recentBookings.map((booking) => (
              <li
                className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                key={booking.id}
              >
                <div>
                  <p className="font-extrabold text-charcoal">
                    {booking.event.title}
                  </p>
                  <p className="mt-1 text-sm text-secondary">
                    {formatDate(booking.event.date)} · {booking.event.venue}
                  </p>
                  <p className="mt-1 font-mono text-xs font-bold text-violet">
                    {booking.reference}
                  </p>
                </div>
                <div className="flex items-center justify-between gap-4 sm:justify-end">
                  <div className="text-right">
                    <p className="font-extrabold text-charcoal">
                      {formatPrice(booking.total)}
                    </p>
                    <p className="mt-1 text-xs font-bold uppercase text-secondary">
                      {booking.status.toLowerCase()}
                    </p>
                  </div>
                  <Link
                    className="rounded-full border border-violet/20 px-4 py-2 text-xs font-extrabold text-violet hover:bg-lavender"
                    href={`/confirmation?bookingId=${encodeURIComponent(booking.id)}`}
                  >
                    View
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        <Link
          className="rounded-3xl bg-charcoal p-6 text-white transition-transform hover:-translate-y-0.5"
          href="/dashboard/bookings"
        >
          <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-lime">
            Booking history
          </p>
          <h2 className="mt-3 text-xl font-extrabold">Review your tickets</h2>
          <p className="mt-2 text-sm text-white/70">
            See event details, ticket quantities, and current status.
          </p>
        </Link>
        <Link
          className="rounded-3xl bg-white p-6 shadow-[0_8px_24px_rgba(115,87,255,0.05)] transition-transform hover:-translate-y-0.5"
          href="/dashboard/profile"
        >
          <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-violet">
            Account profile
          </p>
          <h2 className="mt-3 text-xl font-extrabold text-charcoal">
            View your profile
          </h2>
          <p className="mt-2 text-sm text-secondary">
            Check your name, email, and account role.
          </p>
        </Link>
      </div>
    </DashboardLayout>
  );
}
