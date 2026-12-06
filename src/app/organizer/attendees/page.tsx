import {
  BookingStatus,
  UserRole,
} from "@/generated/prisma/enums";
import DashboardLayout from "@/components/DashboardLayout";
import DashboardPagination from "@/components/DashboardPagination";
import { requireDashboardRole } from "@/lib/dashboard-auth";
import {
  DASHBOARD_PAGE_SIZE,
  parseDashboardPage,
} from "@/lib/dashboard-pagination";
import { prisma } from "@/lib/prisma";

interface OrganizerAttendeesPageProps {
  searchParams: Promise<{ page?: string | string[] }>;
}

const bookingSelect = {
  id: true,
  reference: true,
  status: true,
  total: true,
  createdAt: true,
  user: {
    select: {
      name: true,
      email: true,
    },
  },
  event: {
    select: {
      title: true,
      date: true,
      venue: true,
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

function formatPrice(amount: number): string {
  return `PKR ${new Intl.NumberFormat("en-PK").format(amount)}`;
}

function formatDate(value: Date): string {
  return new Intl.DateTimeFormat("en-PK", {
    dateStyle: "medium",
    timeZone: "Asia/Karachi",
  }).format(value);
}

export default async function OrganizerAttendeesPage({
  searchParams,
}: OrganizerAttendeesPageProps) {
  const user = await requireDashboardRole(
    UserRole.ORGANIZER,
    "/organizer/attendees",
  );
  const params = await searchParams;
  const page = parseDashboardPage(params.page);
  const where = { event: { organizerId: user.id } };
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

  return (
    <DashboardLayout
      area="organizer"
      currentPath="/organizer/attendees"
      description="Attendee and booking details are limited to events owned by your account."
      title="Attendees"
    >
      {bookings.length === 0 ? (
        <section className="rounded-3xl border border-dashed border-violet/25 bg-white p-8 text-center">
          <h2 className="text-xl font-extrabold text-charcoal">
            No attendee bookings yet
          </h2>
          <p className="mt-2 text-sm text-secondary">
            Bookings for your events will appear here.
          </p>
        </section>
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => (
            <article
              className="rounded-3xl border border-violet/10 bg-white p-5 shadow-[0_8px_24px_rgba(115,87,255,0.05)] sm:p-6"
              key={booking.id}
            >
              <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-[0.12em] text-violet">
                    {booking.event.title}
                  </p>
                  <h2 className="mt-2 font-mono text-sm font-extrabold text-charcoal">
                    {booking.reference}
                  </h2>
                  <p className="mt-1 text-sm text-secondary">
                    {formatDate(booking.event.date)} · {booking.event.venue}
                  </p>
                </div>
                <span
                  className={`w-fit rounded-full px-3 py-1 text-xs font-extrabold uppercase ${statusClass[booking.status]}`}
                >
                  {booking.status.toLowerCase()}
                </span>
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <p className="text-xs font-bold uppercase text-secondary">
                    Attendee
                  </p>
                  <p className="mt-1 font-bold text-charcoal">
                    {booking.user.name}
                  </p>
                  <p className="break-all text-sm text-secondary">
                    {booking.user.email}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase text-secondary">
                    Tickets
                  </p>
                  <ul className="mt-1 text-sm font-semibold text-charcoal">
                    {booking.bookingItems.map((item, index) => (
                      <li key={`${booking.id}-ticket-${index}`}>
                        {item.ticketType.name} × {item.quantity}
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase text-secondary">
                    Booking total
                  </p>
                  <p className="mt-1 font-extrabold text-charcoal">
                    {formatPrice(booking.total)}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase text-secondary">
                    Booked
                  </p>
                  <p className="mt-1 text-sm font-semibold text-charcoal">
                    {formatDate(booking.createdAt)}
                  </p>
                </div>
              </div>
            </article>
          ))}
          <DashboardPagination
            page={page}
            pathname="/organizer/attendees"
            totalPages={Math.ceil(total / DASHBOARD_PAGE_SIZE)}
          />
        </div>
      )}
    </DashboardLayout>
  );
}
