import { notFound } from "next/navigation";
import { UserRole } from "@/generated/prisma/enums";
import DashboardLayout from "@/components/DashboardLayout";
import { requireDashboardRole } from "@/lib/dashboard-auth";
import { prisma } from "@/lib/prisma";

export default async function UserProfilePage() {
  const sessionUser = await requireDashboardRole(
    UserRole.USER,
    "/dashboard/profile",
  );
  const user = await prisma.user.findUnique({
    where: { id: sessionUser.id },
    select: {
      name: true,
      email: true,
      role: true,
      createdAt: true,
    },
  });
  if (!user) {
    notFound();
  }

  return (
    <DashboardLayout
      area="user"
      currentPath="/dashboard/profile"
      description="Review the account information associated with your bookings."
      title="Profile"
    >
      <section className="max-w-3xl rounded-3xl border border-violet/10 bg-white p-6 shadow-[0_8px_24px_rgba(115,87,255,0.05)] sm:p-8">
        <dl className="divide-y divide-border">
          <div className="grid gap-1 py-4 sm:grid-cols-[180px_1fr] sm:gap-6">
            <dt className="text-sm font-bold text-secondary">Name</dt>
            <dd className="font-extrabold text-charcoal">{user.name}</dd>
          </div>
          <div className="grid gap-1 py-4 sm:grid-cols-[180px_1fr] sm:gap-6">
            <dt className="text-sm font-bold text-secondary">Email</dt>
            <dd className="break-all font-semibold text-charcoal">
              {user.email}
            </dd>
          </div>
          <div className="grid gap-1 py-4 sm:grid-cols-[180px_1fr] sm:gap-6">
            <dt className="text-sm font-bold text-secondary">Account role</dt>
            <dd className="font-semibold text-charcoal">{user.role}</dd>
          </div>
          <div className="grid gap-1 py-4 sm:grid-cols-[180px_1fr] sm:gap-6">
            <dt className="text-sm font-bold text-secondary">
              Registered on
            </dt>
            <dd className="font-semibold text-charcoal">
              {new Intl.DateTimeFormat("en-PK", {
                dateStyle: "long",
                timeZone: "Asia/Karachi",
              }).format(user.createdAt)}
            </dd>
          </div>
        </dl>
        <p className="mt-4 text-xs leading-5 text-secondary">
          Password and authentication data are never displayed here.
        </p>
      </section>
    </DashboardLayout>
  );
}
