export const DASHBOARD_PAGE_SIZE = 20;

export function parseDashboardPage(value: string | string[] | undefined): number {
  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) {
    return 1;
  }

  const page = Number(value);
  const skip = (page - 1) * DASHBOARD_PAGE_SIZE;
  return Number.isSafeInteger(page) &&
    Number.isSafeInteger(skip) &&
    page <= 100_000
    ? page
    : 1;
}
