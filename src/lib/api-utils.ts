import {
  AuthenticationRequiredError,
  AuthorizationDeniedError,
  InvalidObjectIdError,
  ResourceNotFoundError,
} from "@/lib/auth-guards";

const objectIdPattern = /^[0-9a-f]{24}$/i;

export class ApiConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ApiConflictError";
  }
}

export function apiError(message: string, status: number): Response {
  return Response.json({ error: message }, { status });
}

export function isObjectId(value: string): boolean {
  return objectIdPattern.test(value);
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function readJsonObject(
  request: Request,
): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await request.json();
    return isRecord(body) ? body : null;
  } catch {
    return null;
  }
}

export function hasOnlyKeys(
  value: Record<string, unknown>,
  allowedKeys: readonly string[],
): boolean {
  const allowed = new Set(allowedKeys);
  return Object.keys(value).every((key) => allowed.has(key));
}

export function hasOnlyQueryParams(
  params: URLSearchParams,
  allowedKeys: readonly string[],
): boolean {
  const allowed = new Set(allowedKeys);
  for (const key of params.keys()) {
    if (!allowed.has(key) || params.getAll(key).length > 1) {
      return false;
    }
  }
  return true;
}

export function parsePagination(
  params: URLSearchParams,
): { page: number; limit: number; skip: number } | null {
  const pageValue = params.get("page");
  const limitValue = params.get("limit");

  if (
    (pageValue !== null && !/^[1-9]\d*$/.test(pageValue)) ||
    (limitValue !== null && !/^[1-9]\d*$/.test(limitValue))
  ) {
    return null;
  }

  const page = pageValue === null ? 1 : Number(pageValue);
  const limit = limitValue === null ? 20 : Number(limitValue);
  const skip = (page - 1) * limit;

  if (
    !Number.isSafeInteger(page) ||
    !Number.isSafeInteger(limit) ||
    !Number.isSafeInteger(skip) ||
    limit > 100
  ) {
    return null;
  }

  return { page, limit, skip };
}

export function apiErrorResponse(
  error: unknown,
  options: { hideAuthorizationErrors?: boolean } = {},
): Response {
  if (error instanceof AuthenticationRequiredError) {
    return apiError("Authentication is required.", 401);
  }
  if (error instanceof AuthorizationDeniedError) {
    return options.hideAuthorizationErrors
      ? apiError("The requested resource was not found.", 404)
      : apiError("You are not allowed to perform this action.", 403);
  }
  if (error instanceof InvalidObjectIdError) {
    return apiError("The resource identifier is invalid.", 400);
  }
  if (error instanceof ResourceNotFoundError) {
    return apiError("The requested resource was not found.", 404);
  }
  if (error instanceof ApiConflictError) {
    return apiError(error.message, 409);
  }

  const prismaCode = getPrismaCode(error);
  if (
    prismaCode === "P2002" ||
    prismaCode === "P2003" ||
    prismaCode === "P2028" ||
    prismaCode === "P2034"
  ) {
    return apiError("The operation conflicts with the current resource state.", 409);
  }
  if (prismaCode === "P2025") {
    return apiError("The requested resource was not found.", 404);
  }

  console.error(
    "API request failed.",
    error instanceof Error ? error.name : "UnknownError",
    prismaCode ?? "NoPrismaCode",
  );
  return apiError("An unexpected error occurred.", 500);
}

function getPrismaCode(error: unknown): string | null {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof error.code === "string"
  ) {
    return error.code;
  }
  return null;
}
