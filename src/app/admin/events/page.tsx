import {
  EventStatus,
  UserRole,
} from "@/generated/prisma/enums";
import DashboardLayout from "@/components/DashboardLayout";
import DashboardPagination from "@/components/DashboardPagination";
import {
  EventApprovalControls,
  EventDeleteForm,
  EventEditForm,
} from "@/components/DashboardEventForms";
import { requireDashboardRole } from "@/lib/dashboard-auth";
import {
  DASHBOARD_PAGE_SIZE,
  parseDashboardPage,
} from "@/lib/dashboard-pagination";
import { prisma } from "@/lib/prisma";

interface AdminEventsPageProps {
  searchParams: Promise<{
    page?: string | string[];
    status?: string | string[];
  }>;
}

const eventStatuses = new Set<string>(Object.values(EventStatus));

const eventSelect = {
  id: true,
  title: true,
  description: true,
  category: true,
  date: true,
  venue: true,
  city: true,
  status: true,
  organizer: {
    select: {
      name: true,
      email: true,
    },
  },
  ticketTypes: {
    orderBy: { price: "asc" },
    select: {
      id: true,
      name: true,
      price: true,
      capacity: true,
      reservedCount: true,
    },
  },
} as const;

function formatDate(value: Date): string {
  return new Intl.DateTimeFormat("en-PK", {
    dateStyle: "long",
    timeZone: "Asia/Karachi",
  }).format(value);
}

function formatPrice(amount: number): string {
  return `PKR ${new Intl.NumberFormat("en-PK").format(amount)}`;
}

function selectedStatus(
  value: string | string[] | undefined,
): EventStatus | undefined {
  if (
    typeof value === "string" &&
    eventStatuses.has(value)
  ) {
    return value as EventStatus;
  }
  return undefined;
}

export default async function AdminEventsPage({
  searchParams,
}: AdminEventsPageProps) {
  await requireDashboardRole(UserRole.ADMIN, "/admin/events");
  const params = await searchParams;
  const page = parseDashboardPage(params.page);
  const status = selectedStatus(params.status);
  const where = status ? { status } : {};
  const [total, events] = await Promise.all([
    prisma.event.count({ where }),
    prisma.event.findMany({
      where,
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      skip: (page - 1) * DASHBOARD_PAGE_SIZE,
      take: DASHBOARD_PAGE_SIZE,
      select: eventSelect,
    }),
  ]);
  const filterSearch: Record<string, string> = status ? { status } : {};

  return (
    <DashboardLayout
      area="admin"
      currentPath="/admin/events"
      description="Review event submissions, manage approved listings, and inspect inventory."
      title="Event management"
    >
      <form
        action="/admin/events"
        className="flex flex-col gap-3 rounded-3xl border border-violet/10 bg-white p-5 sm:flex-row sm:items-end"
        method="get"
      >
        <label className="grid gap-2 text-sm font-bold text-charcoal">
          Approval status
          <select
            className="min-h-11 min-w-48 rounded-xl border border-border bg-white px-3 text-sm font-normal"
            defaultValue={status ?? ""}
            name="status"
          >
            <option value="">All statuses</option>
            <option value={EventStatus.PENDING}>Pending</option>
            <option value={EventStatus.APPROVED}>Approved</option>
            <option value={EventStatus.REJECTED}>Rejected</option>
          </select>
        </label>
        <button
          className="min-h-11 rounded-full bg-violet px-5 text-sm font-bold text-white hover:bg-[#6247ed]"
          type="submit"
        >
          Filter
        </button>
      </form>

      {events.length === 0 ? (
        <section className="rounded-3xl border border-dashed border-violet/25 bg-white p-8 text-center">
          <h2 className="text-xl font-extrabold text-charcoal">
            No matching events
          </h2>
          <p className="mt-2 text-sm text-secondary">
            Event submissions that match this filter will appear here.
          </p>
        </section>
      ) : (
        <div className="space-y-5">
          {events.map((event) => {
            const formEvent = {
              id: event.id,
              title: event.title,
              description: event.description,
              category: event.category,
              date: event.date.toISOString(),
              venue: event.venue,
              city: event.city,
              ticketTypes: event.ticketTypes.map(
                ({ id, name, price, capacity }) => ({
                  id,
                  name,
                  price,
                  capacity,
                }),
              ),
            };

            return (
              <article
                className="rounded-3xl border border-violet/10 bg-white p-5 shadow-[0_8px_24px_rgba(115,87,255,0.05)] sm:p-7"
                key={event.id}
              >
                <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-violet">
                      {event.category}
                    </p>
                    <h2 className="mt-2 text-xl font-extrabold text-charcoal">
                      {event.title}
                    </h2>
                    <p className="mt-1 text-sm text-secondary">
                      {formatDate(event.date)} · {event.venue}, {event.city}
                    </p>
                    <p className="mt-2 text-xs text-secondary">
                      Organizer: {event.organizer.name} ·{" "}
                      <span className="break-all">{event.organizer.email}</span>
                    </p>
                  </div>
                  <span className="w-fit rounded-full bg-lavender px-3 py-1 text-xs font-extrabold uppercase text-violet">
                    {event.status.toLowerCase()}
                  </span>
                </header>

                <p className="mt-4 whitespace-pre-line text-sm leading-6 text-secondary">
                  {event.description}
                </p>

                <div className="mt-5 overflow-x-auto">
                  <table className="w-full min-w-[560px] text-left text-sm">
                    <thead className="border-b border-border text-xs uppercase text-secondary">
                      <tr>
                        <th className="py-3 pr-4">Ticket type</th>
                        <th className="py-3 pr-4">Price</th>
                        <th className="py-3 pr-4">Capacity</th>
                        <th className="py-3 pr-4">Reserved</th>
                        <th className="py-3">Available</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {event.ticketTypes.map((ticket) => (
                        <tr key={ticket.id}>
                          <td className="py-3 pr-4 font-bold text-charcoal">
                            {ticket.name}
                          </td>
                          <td className="py-3 pr-4 text-secondary">
                            {formatPrice(ticket.price)}
                          </td>
                          <td className="py-3 pr-4 text-secondary">
                            {ticket.capacity}
                          </td>
                          <td className="py-3 pr-4 text-secondary">
                            {ticket.reservedCount}
                          </td>
                          <td className="py-3 text-secondary">
                            {Math.max(0, ticket.capacity - ticket.reservedCount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <EventApprovalControls
                  eventId={event.id}
                  status={event.status}
                />
                <EventEditForm event={formEvent} />
                <EventDeleteForm eventId={event.id} />
              </article>
            );
          })}
          <DashboardPagination
            page={page}
            pathname="/admin/events"
            search={filterSearch}
            totalPages={Math.ceil(total / DASHBOARD_PAGE_SIZE)}
          />
        </div>
      )}
    </DashboardLayout>
  );
}
