import Link from "next/link";
import type { ReactNode } from "react";

export type DashboardArea = "user" | "organizer" | "admin";

interface DashboardLink {
  href: string;
  label: string;
}

interface DashboardLayoutProps {
  area: DashboardArea;
  currentPath: string;
  title: string;
  description: string;
  children: ReactNode;
}

const areaLabels: Record<DashboardArea, string> = {
  user: "Your account",
  organizer: "Organizer workspace",
  admin: "Administration",
};

const areaLinks: Record<DashboardArea, readonly DashboardLink[]> = {
  user: [
    { href: "/dashboard", label: "Overview" },
    { href: "/dashboard/bookings", label: "My bookings" },
    { href: "/dashboard/profile", label: "Profile" },
  ],
  organizer: [
    { href: "/organizer", label: "Overview" },
    { href: "/organizer/events", label: "My events" },
    { href: "/organizer/attendees", label: "Attendees" },
  ],
  admin: [
    { href: "/admin", label: "Overview" },
    { href: "/admin/events", label: "Events" },
    { href: "/admin/bookings", label: "Bookings" },
    { href: "/admin/users", label: "Users" },
  ],
};

export default function DashboardLayout({
  area,
  currentPath,
  title,
  description,
  children,
}: DashboardLayoutProps) {
  return (
    <div className="bg-lavender/50">
      <div className="mx-auto w-[min(100%-2.5rem,1180px)] py-10 sm:py-14">
        <header className="max-w-3xl">
          <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-violet">
            {areaLabels[area]}
          </p>
          <h1 className="mt-3 text-4xl font-extrabold leading-tight tracking-[-0.055em] text-charcoal sm:text-5xl">
            {title}
          </h1>
          <p className="mt-3 text-base leading-7 text-secondary">
            {description}
          </p>
        </header>

        <div className="mt-8 rounded-3xl border border-violet/10 bg-white p-2 shadow-[0_8px_24px_rgba(115,87,255,0.06)]">
          <nav
            aria-label={`${areaLabels[area]} navigation`}
            className="flex flex-wrap gap-2"
          >
            {areaLinks[area].map((link) => {
              const isCurrent = currentPath === link.href;
              return (
                <Link
                  aria-current={isCurrent ? "page" : undefined}
                  className={`rounded-full px-4 py-2.5 text-sm font-bold transition-colors ${
                    isCurrent
                      ? "bg-violet text-white"
                      : "text-secondary hover:bg-lavender hover:text-violet"
                  }`}
                  href={link.href}
                  key={link.href}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="mt-8 space-y-8">{children}</div>
      </div>
    </div>
  );
}
