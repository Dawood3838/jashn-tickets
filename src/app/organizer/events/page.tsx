import {
  EventStatus,
  UserRole,
} from "@/generated/prisma/enums";
import DashboardLayout from "@/components/DashboardLayout";
import DashboardPagination from "@/components/DashboardPagination";
import {
  EventCreateForm,
  EventDeleteForm,
  EventEditForm,
} from "@/components/DashboardEventForms";
import { requireDashboardRole } from "@/lib/dashboard-auth";
import {
  DASHBOARD_PAGE_SIZE,
  parseDashboardPage,
} from "@/lib/dashboard-pagination";
import { prisma } from "@/lib/prisma";

interface OrganizerEventsPageProps {
  searchParams: Promise<{ page?: string | string[] }>;
}

const eventSelect = {
  id: true,
  title: true,
  description: true,
  category: true,
  date: true,
  venue: true,
  city: true,
  status: true,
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

export default async function OrganizerEventsPage({
  searchParams,
}: OrganizerEventsPageProps) {
  const user = await requireDashboardRole(
    UserRole.ORGANIZER,
    "/organizer/events",
  );
  const params = await searchParams;
  const page = parseDashboardPage(params.page);
  const where = { organizerId: user.id };
  const [total, events] = await Promise.all([
    prisma.event.count({ where }),
    prisma.event.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * DASHBOARD_PAGE_SIZE,
      take: DASHBOARD_PAGE_SIZE,
      select: eventSelect,
    }),
  ]);

  return (
    <DashboardLayout
      area="organizer"
      currentPath="/organizer/events"
      description="Create events and manage only the events assigned to your account."
      title="My events"
    >
      <section className="rounded-3xl border border-violet/10 bg-white p-5 shadow-[0_8px_24px_rgba(115,87,255,0.05)] sm:p-7">
        <details>
          <summary className="cursor-pointer text-lg font-extrabold text-violet">
            Create an event
          </summary>
          <div className="mt-5">
            <EventCreateForm />
          </div>
        </details>
      </section>

      {events.length === 0 ? (
        <section className="rounded-3xl border border-dashed border-violet/25 bg-white p-8 text-center">
          <h2 className="text-xl font-extrabold text-charcoal">
            No events created yet
          </h2>
          <p className="mt-2 text-sm text-secondary">
            Create an event above to submit it for review.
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
            const totalCapacity = event.ticketTypes.reduce(
              (sum, ticket) => sum + ticket.capacity,
              0,
            );
            const reserved = event.ticketTypes.reduce(
              (sum, ticket) => sum + ticket.reservedCount,
              0,
            );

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
                  </div>
                  <span
                    className={`w-fit rounded-full px-3 py-1 text-xs font-extrabold uppercase ${
                      event.status === EventStatus.APPROVED
                        ? "bg-lime text-charcoal"
                        : event.status === EventStatus.REJECTED
                          ? "bg-red-50 text-red-800"
                          : "bg-lavender text-violet"
                    }`}
                  >
                    {event.status.toLowerCase()}
                  </span>
                </header>
                <p className="mt-4 max-w-3xl whitespace-pre-line text-sm leading-6 text-secondary">
                  {event.description}
                </p>

                <div className="mt-5 grid gap-3 sm:grid-cols-3">
                  <div className="rounded-2xl bg-lavender/60 p-4">
                    <p className="text-xs font-bold uppercase text-secondary">
                      Ticket types
                    </p>
                    <p className="mt-1 font-extrabold text-charcoal">
                      {event.ticketTypes.length}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-lavender/60 p-4">
                    <p className="text-xs font-bold uppercase text-secondary">
                      Total capacity
                    </p>
                    <p className="mt-1 font-extrabold text-charcoal">
                      {totalCapacity}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-lavender/60 p-4">
                    <p className="text-xs font-bold uppercase text-secondary">
                      Available
                    </p>
                    <p className="mt-1 font-extrabold text-charcoal">
                      {Math.max(0, totalCapacity - reserved)}
                    </p>
                  </div>
                </div>

                <div className="mt-4 overflow-x-auto">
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

                <EventEditForm event={formEvent} />
                <EventDeleteForm eventId={event.id} />
              </article>
            );
          })}
          <DashboardPagination
            page={page}
            pathname="/organizer/events"
            totalPages={Math.ceil(total / DASHBOARD_PAGE_SIZE)}
          />
        </div>
      )}
    </DashboardLayout>
  );
}
