import { UserRole } from "@/generated/prisma/enums";
import DashboardLayout from "@/components/DashboardLayout";
import DashboardPagination from "@/components/DashboardPagination";
import { requireDashboardRole } from "@/lib/dashboard-auth";
import {
  DASHBOARD_PAGE_SIZE,
  parseDashboardPage,
} from "@/lib/dashboard-pagination";
import { prisma } from "@/lib/prisma";

interface AdminUsersPageProps {
  searchParams: Promise<{ page?: string | string[] }>;
}

function formatDate(value: Date): string {
  return new Intl.DateTimeFormat("en-PK", {
    dateStyle: "medium",
    timeZone: "Asia/Karachi",
  }).format(value);
}

export default async function AdminUsersPage({
  searchParams,
}: AdminUsersPageProps) {
  await requireDashboardRole(UserRole.ADMIN, "/admin/users");
  const params = await searchParams;
  const page = parseDashboardPage(params.page);
  const [total, users] = await Promise.all([
    prisma.user.count(),
    prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * DASHBOARD_PAGE_SIZE,
      take: DASHBOARD_PAGE_SIZE,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
      },
    }),
  ]);

  return (
    <DashboardLayout
      area="admin"
      currentPath="/admin/users"
      description="Registered account details are shown without authentication secrets."
      title="User directory"
    >
      {users.length === 0 ? (
        <section className="rounded-3xl border border-dashed border-violet/25 bg-white p-8 text-center">
          <h2 className="text-xl font-extrabold text-charcoal">
            No users found
          </h2>
        </section>
      ) : (
        <div className="overflow-x-auto rounded-3xl border border-violet/10 bg-white shadow-[0_8px_24px_rgba(115,87,255,0.05)]">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-lavender/60 text-xs uppercase tracking-[0.08em] text-secondary">
              <tr>
                <th className="px-5 py-4">Name</th>
                <th className="px-5 py-4">Email</th>
                <th className="px-5 py-4">Role</th>
                <th className="px-5 py-4">Registered</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {users.map((user) => (
                <tr key={user.id}>
                  <td className="px-5 py-4 font-bold text-charcoal">
                    {user.name}
                  </td>
                  <td className="break-all px-5 py-4 text-secondary">
                    {user.email}
                  </td>
                  <td className="px-5 py-4">
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-extrabold ${
                        user.role === UserRole.ADMIN
                          ? "bg-charcoal text-white"
                          : user.role === UserRole.ORGANIZER
                            ? "bg-lavender text-violet"
                            : "bg-lime text-charcoal"
                      }`}
                    >
                      {user.role}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-secondary">
                    {formatDate(user.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="p-5">
            <DashboardPagination
              page={page}
              pathname="/admin/users"
              totalPages={Math.ceil(total / DASHBOARD_PAGE_SIZE)}
            />
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
