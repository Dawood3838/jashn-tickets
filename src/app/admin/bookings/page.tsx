import {
  BookingStatus,
  UserRole,
} from "@/generated/prisma/enums";
import DashboardBookingControls from "@/components/DashboardBookingControls";
import DashboardLayout from "@/components/DashboardLayout";
import DashboardPagination from "@/components/DashboardPagination";
import { requireDashboardRole } from "@/lib/dashboard-auth";
import {
  DASHBOARD_PAGE_SIZE,
  parseDashboardPage,
} from "@/lib/dashboard-pagination";
import { prisma } from "@/lib/prisma";

interface AdminBookingsPageProps {
  searchParams: Promise<{
    page?: string | string[];
    status?: string | string[];
  }>;
}

const bookingStatuses = new Set<string>(Object.values(BookingStatus));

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
      unitPrice: true,
      ticketType: { select: { name: true } },
    },
  },
} as const;

function selectedStatus(
  value: string | string[] | undefined,
): BookingStatus | undefined {
  if (typeof value === "string" && bookingStatuses.has(value)) {
    return value as BookingStatus;
  }
  return undefined;
}

function formatDate(value: Date): string {
  return new Intl.DateTimeFormat("en-PK", {
    dateStyle: "medium",
    timeZone: "Asia/Karachi",
  }).format(value);
}

function formatPrice(amount: number): string {
  return `PKR ${new Intl.NumberFormat("en-PK").format(amount)}`;
}

export default async function AdminBookingsPage({
  searchParams,
}: AdminBookingsPageProps) {
  await requireDashboardRole(UserRole.ADMIN, "/admin/bookings");
  const params = await searchParams;
  const page = parseDashboardPage(params.page);
  const status = selectedStatus(params.status);
  const where = status ? { status } : {};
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
  const filterSearch: Record<string, string> = status ? { status } : {};

  return (
    <DashboardLayout
      area="admin"
      currentPath="/admin/bookings"
      description="Inspect saved booking records and apply only valid status transitions."
      title="Booking management"
    >
      <form
        action="/admin/bookings"
        className="flex flex-col gap-3 rounded-3xl border border-violet/10 bg-white p-5 sm:flex-row sm:items-end"
        method="get"
      >
        <label className="grid gap-2 text-sm font-bold text-charcoal">
          Booking status
          <select
            className="min-h-11 min-w-48 rounded-xl border border-border bg-white px-3 text-sm font-normal"
            defaultValue={status ?? ""}
            name="status"
          >
            <option value="">All statuses</option>
            <option value={BookingStatus.PENDING}>Pending</option>
            <option value={BookingStatus.CONFIRMED}>Confirmed</option>
            <option value={BookingStatus.CANCELLED}>Cancelled</option>
          </select>
        </label>
        <button
          className="min-h-11 rounded-full bg-violet px-5 text-sm font-bold text-white hover:bg-[#6247ed]"
          type="submit"
        >
          Filter
        </button>
      </form>

      {bookings.length === 0 ? (
        <section className="rounded-3xl border border-dashed border-violet/25 bg-white p-8 text-center">
          <h2 className="text-xl font-extrabold text-charcoal">
            No bookings found
          </h2>
          <p className="mt-2 text-sm text-secondary">
            Saved booking history matching this filter will appear here.
          </p>
        </section>
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => (
            <article
              className="rounded-3xl border border-violet/10 bg-white p-5 shadow-[0_8px_24px_rgba(115,87,255,0.05)] sm:p-6"
              key={booking.id}
            >
              <div className="flex flex-col gap-4 border-b border-border pb-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="font-mono text-sm font-extrabold text-violet">
                    {booking.reference}
                  </p>
                  <h2 className="mt-2 text-lg font-extrabold text-charcoal">
                    {booking.event.title}
                  </h2>
                  <p className="mt-1 text-sm text-secondary">
                    {formatDate(booking.event.date)} · {booking.event.venue}
                  </p>
                </div>
                <span className="w-fit rounded-full bg-lavender px-3 py-1 text-xs font-extrabold uppercase text-violet">
                  {booking.status.toLowerCase()}
                </span>
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <p className="text-xs font-bold uppercase text-secondary">
                    Customer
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
                    Ticket selection
                  </p>
                  <ul className="mt-1 text-sm font-semibold text-charcoal">
                    {booking.bookingItems.map((item, index) => (
                      <li key={`${booking.id}-ticket-${index}`}>
                        {item.ticketType.name} × {item.quantity} ·{" "}
                        {formatPrice(item.unitPrice)}
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase text-secondary">
                    Total
                  </p>
                  <p className="mt-1 font-extrabold text-charcoal">
                    {formatPrice(booking.total)}
                  </p>
                  <p className="mt-1 text-xs text-secondary">
                    Created {formatDate(booking.createdAt)}
                  </p>
                </div>
                <div className="flex items-start">
                  <DashboardBookingControls
                    bookingId={booking.id}
                    status={booking.status}
                  />
                </div>
              </div>
            </article>
          ))}
          <DashboardPagination
            page={page}
            pathname="/admin/bookings"
            search={filterSearch}
            totalPages={Math.ceil(total / DASHBOARD_PAGE_SIZE)}
          />
        </div>
      )}
    </DashboardLayout>
  );
}
