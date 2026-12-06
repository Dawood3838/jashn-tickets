"use server";

import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { signIn } from "@/auth";
import { getSafeCallbackUrl } from "@/lib/safe-callback-url";

const INVALID_CREDENTIALS_MESSAGE = "Email or password is incorrect.";
const SIGN_IN_ERROR_MESSAGE =
  "We couldn't sign you in right now. Please try again later.";

export type LoginState = {
  error: string | null;
};

export async function loginUser(
  _previousState: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const rawEmail = formData.get("email");
  const password = formData.get("password");
  const callbackUrl = getSafeCallbackUrl(formData.get("callbackUrl"));

  if (
    typeof rawEmail !== "string" ||
    typeof password !== "string" ||
    !rawEmail.trim() ||
    !password
  ) {
    return { error: INVALID_CREDENTIALS_MESSAGE };
  }

  let destination: unknown;

  try {
    destination = await signIn("credentials", {
      email: rawEmail.trim().toLowerCase(),
      password,
      redirect: false,
      redirectTo: callbackUrl,
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return {
        error:
          error.type === "CredentialsSignin"
            ? INVALID_CREDENTIALS_MESSAGE
            : SIGN_IN_ERROR_MESSAGE,
      };
    }

    throw error;
  }

  if (typeof destination !== "string") {
    throw new Error("Auth.js returned an invalid sign-in result.");
  }

  const resultUrl = new URL(destination, "http://localhost");
  if (resultUrl.searchParams.has("error")) {
    return {
      error:
        resultUrl.searchParams.get("error") === "CredentialsSignin"
          ? INVALID_CREDENTIALS_MESSAGE
          : SIGN_IN_ERROR_MESSAGE,
    };
  }

  redirect(callbackUrl);
}
