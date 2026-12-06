import Link from "next/link";
import { BookingStatus, UserRole } from "@/generated/prisma/enums";
import DashboardLayout from "@/components/DashboardLayout";
import DashboardPagination from "@/components/DashboardPagination";
import { requireDashboardRole } from "@/lib/dashboard-auth";
import {
  DASHBOARD_PAGE_SIZE,
  parseDashboardPage,
} from "@/lib/dashboard-pagination";
import { prisma } from "@/lib/prisma";

interface BookingHistoryPageProps {
  searchParams: Promise<{ page?: string | string[] }>;
}

const bookingSelect = {
  id: true,
  reference: true,
  status: true,
  total: true,
  event: {
    select: {
      title: true,
      date: true,
      venue: true,
      city: true,
    },
  },
  bookingItems: {
    select: {
      quantity: true,
      ticketType: { select: { name: true } },
    },
  },
} as const;

const statusClass: Record<BookingStatus, string> = {
  [BookingStatus.PENDING]: "bg-lavender text-violet",
  [BookingStatus.CONFIRMED]: "bg-lime text-charcoal",
  [BookingStatus.CANCELLED]: "bg-charcoal/10 text-charcoal",
};

function formatDate(value: Date): string {
  return new Intl.DateTimeFormat("en-PK", {
    dateStyle: "long",
    timeZone: "Asia/Karachi",
  }).format(value);
}

function formatPrice(amount: number): string {
  return `PKR ${new Intl.NumberFormat("en-PK").format(amount)}`;
}

export default async function UserBookingsPage({
  searchParams,
}: BookingHistoryPageProps) {
  const user = await requireDashboardRole(
    UserRole.USER,
    "/dashboard/bookings",
  );
  const params = await searchParams;
  const page = parseDashboardPage(params.page);
  const where = { userId: user.id };
  const [total, bookings] = await Promise.all([
    prisma.booking.count({ where }),
    prisma.booking.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * DASHBOARD_PAGE_SIZE,
      take: DASHBOARD_PAGE_SIZE,
      select: bookingSelect,
    }),
  ]);
  const totalPages = Math.ceil(total / DASHBOARD_PAGE_SIZE);

  return (
    <DashboardLayout
      area="user"
      currentPath="/dashboard/bookings"
      description="Your bookings are private to your account."
      title="Booking history"
    >
      {bookings.length === 0 ? (
        <section className="rounded-3xl border border-dashed border-violet/25 bg-white p-8 text-center">
          <h2 className="text-xl font-extrabold text-charcoal">
            {total === 0 ? "No bookings yet" : "No bookings on this page"}
          </h2>
          <p className="mt-2 text-sm leading-6 text-secondary">
            {total === 0
              ? "Your saved bookings will appear here after you reserve tickets."
              : "Try an earlier page to find your booking history."}
          </p>
          {total === 0 ? (
            <Link
              className="mt-5 inline-flex min-h-11 items-center rounded-full bg-violet px-5 text-sm font-bold text-white hover:bg-[#6247ed]"
              href="/events"
            >
              Browse events
            </Link>
          ) : null}
        </section>
      ) : (
        <div className="space-y-5">
          {bookings.map((booking) => (
            <article
              className="rounded-3xl border border-violet/10 bg-white p-5 shadow-[0_8px_24px_rgba(115,87,255,0.05)] sm:p-7"
              key={booking.id}
            >
              <div className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="font-mono text-sm font-extrabold text-violet">
                    {booking.reference}
                  </p>
                  <h2 className="mt-2 text-xl font-extrabold text-charcoal">
                    {booking.event.title}
                  </h2>
                  <p className="mt-1 text-sm text-secondary">
                    {formatDate(booking.event.date)} · {booking.event.venue},{" "}
                    {booking.event.city}
                  </p>
                </div>
                <span
                  className={`inline-flex w-fit rounded-full px-3 py-1 text-xs font-extrabold uppercase tracking-[0.08em] ${statusClass[booking.status]}`}
                >
                  {booking.status.toLowerCase()}
                </span>
              </div>

              <div className="grid gap-5 pt-5 sm:grid-cols-[1fr_auto]">
                <div>
                  <h3 className="text-xs font-extrabold uppercase tracking-[0.12em] text-secondary">
                    Tickets
                  </h3>
                  <ul className="mt-2 space-y-1">
                    {booking.bookingItems.map((item, index) => (
                      <li
                        className="text-sm font-semibold text-charcoal"
                        key={`${booking.id}-${index}`}
                      >
                        {item.ticketType.name} × {item.quantity}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="flex items-end justify-between gap-4 sm:flex-col sm:items-end">
                  <div className="sm:text-right">
                    <p className="text-xs font-bold uppercase tracking-[0.12em] text-secondary">
                      Total
                    </p>
                    <p className="mt-1 text-lg font-extrabold text-charcoal">
                      {formatPrice(booking.total)}
                    </p>
                  </div>
                  <Link
                    className="inline-flex min-h-10 items-center rounded-full border border-violet/20 px-4 text-sm font-bold text-violet hover:bg-lavender"
                    href={`/confirmation?bookingId=${encodeURIComponent(booking.id)}`}
                  >
                    View confirmation
                  </Link>
                </div>
              </div>
            </article>
          ))}
          <DashboardPagination
            page={page}
            pathname="/dashboard/bookings"
            totalPages={totalPages}
          />
        </div>
      )}
    </DashboardLayout>
  );
}
