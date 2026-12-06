import Link from "next/link";
import { Suspense } from "react";
import { logout } from "@/app/actions/logout";
import { auth } from "@/auth";
import Button from "@/components/Button";
import { UserRole } from "@/generated/prisma/enums";

const navigationLinks = [
  { href: "/", label: "Home" },
  { href: "/events", label: "Events" },
  { href: "/booking", label: "Booking" },
  { href: "/support", label: "Support" },
] as const;

async function AuthNavigationControl() {
  const session = await auth();
  const isAuthenticated = Boolean(session?.user?.id);

  if (isAuthenticated) {
    const dashboardHref =
      session?.user?.role === UserRole.ADMIN
        ? "/admin"
        : session?.user?.role === UserRole.ORGANIZER
          ? "/organizer"
          : "/dashboard";

    return (
      <div className="flex items-center gap-2">
        <Link
          className="rounded-full px-3 py-2.5 text-xs font-bold text-violet transition-colors hover:bg-lavender"
          href={dashboardHref}
        >
          Dashboard
        </Link>
        <form action={logout}>
          <Button
            className="px-4 py-2.5 text-xs"
            type="submit"
            variant="outline"
          >
            Log out
          </Button>
        </form>
      </div>
    );
  }

  return (
    <Link
      className="rounded-full px-3 py-2.5 text-xs font-bold text-violet transition-colors hover:bg-lavender"
      href="/login"
    >
      Log in
    </Link>
  );
}

function AuthNavigationFallback() {
  return <span aria-hidden="true" className="inline-block h-11 w-20" />;
}

export default function Navbar() {
  return (
    <header className="sticky top-0 z-20 border-b border-charcoal/10 bg-white/90 text-charcoal shadow-[0_4px_20px_rgba(17,24,39,0.04)] backdrop-blur-md">
      <div className="mx-auto flex w-[min(100%-2.5rem,1180px)] flex-wrap items-center justify-between gap-x-8 gap-y-3 py-4 sm:min-h-20 sm:flex-nowrap sm:py-0">
        <Link
          className="inline-flex items-center gap-2.5 text-base font-extrabold tracking-[-0.03em]"
          href="/"
          aria-label="Jashn Tickets home"
        >
          <span
            className="grid h-8 w-8 rotate-[-6deg] place-items-center rounded-xl bg-violet text-sm font-black text-white shadow-[3px_3px_0_0_#c7f36b]"
            aria-hidden="true"
          >
            J
          </span>
          <span>
            Jashn <strong className="font-black text-violet">Tickets</strong>
          </span>
        </Link>

        <nav
          className="order-3 flex w-full items-center justify-between gap-4 text-sm font-semibold text-secondary sm:order-none sm:w-auto sm:gap-7"
          aria-label="Main navigation"
        >
          {navigationLinks.map((link) => (
            <Link
              className="rounded-full px-2 py-2 transition-colors hover:bg-lavender hover:text-violet sm:py-2"
              href={link.href}
              key={link.href}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2 sm:gap-3">
          <Suspense fallback={<AuthNavigationFallback />}>
            <AuthNavigationControl />
          </Suspense>
          <Link
            className="inline-flex items-center gap-2 rounded-full bg-violet px-4 py-2.5 text-xs font-bold text-white shadow-[0_8px_18px_rgba(115,87,255,0.22)] transition-transform hover:-translate-y-0.5 hover:bg-[#6247ed]"
            href="/events"
          >
            Explore events{" "}
            <span className="text-base text-lime" aria-hidden="true">
              ↗
            </span>
          </Link>
        </div>
      </div>
    </header>
  );
}
