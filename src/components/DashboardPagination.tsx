import Link from "next/link";

interface DashboardPaginationProps {
  pathname: string;
  page: number;
  totalPages: number;
  search?: Record<string, string>;
}

export default function DashboardPagination({
  pathname,
  page,
  totalPages,
  search = {},
}: DashboardPaginationProps) {
  if (totalPages <= 1) {
    return null;
  }

  function hrefFor(targetPage: number): string {
    const params = new URLSearchParams(search);
    params.set("page", String(targetPage));
    return `${pathname}?${params.toString()}`;
  }

  return (
    <nav
      aria-label="Pagination"
      className="flex items-center justify-between gap-4"
    >
      {page > 1 ? (
        <Link
          className="rounded-full border border-violet/20 px-4 py-2 text-sm font-bold text-violet hover:bg-lavender"
          href={hrefFor(page - 1)}
        >
          Previous
        </Link>
      ) : (
        <span />
      )}
      <p className="text-sm font-semibold text-secondary">
        Page {page} of {totalPages}
      </p>
      {page < totalPages ? (
        <Link
          className="rounded-full border border-violet/20 px-4 py-2 text-sm font-bold text-violet hover:bg-lavender"
          href={hrefFor(page + 1)}
        >
          Next
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}
