import "server-only";

const DEFAULT_CALLBACK_URL = "/events";
const CALLBACK_ORIGIN = "https://jashn.invalid";
const INVALID_PERCENT_ESCAPE = /%(?![0-9a-f]{2})/i;
const ENCODED_PATH_SEPARATOR = /%(?:2f|5c)/i;
const CONTROL_CHARACTER = /[\u0000-\u001f\u007f]/;

export function getSafeCallbackUrl(value: unknown): string {
  if (
    typeof value !== "string" ||
    value.length === 0 ||
    value.length > 2048 ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\") ||
    CONTROL_CHARACTER.test(value) ||
    INVALID_PERCENT_ESCAPE.test(value)
  ) {
    return DEFAULT_CALLBACK_URL;
  }

  try {
    const url = new URL(value, CALLBACK_ORIGIN);
    if (
      url.origin !== CALLBACK_ORIGIN ||
      url.username ||
      url.password ||
      url.hash ||
      url.pathname.startsWith("//") ||
      ENCODED_PATH_SEPARATOR.test(url.pathname)
    ) {
      return DEFAULT_CALLBACK_URL;
    }

    return `${url.pathname}${url.search}`;
  } catch {
    return DEFAULT_CALLBACK_URL;
  }
}
