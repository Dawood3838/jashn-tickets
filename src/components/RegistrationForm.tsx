"use client";

import Link from "next/link";
import { useActionState } from "react";
import Button from "@/components/Button";
import {
  registerUser,
  type RegistrationResult,
} from "@/app/actions/register";

const initialState: RegistrationResult = {
  success: false,
  message: "",
};

async function submitRegistration(
  _previousState: RegistrationResult,
  formData: FormData,
): Promise<RegistrationResult> {
  return registerUser(formData);
}

export default function RegistrationForm() {
  const [state, formAction, isPending] = useActionState(
    submitRegistration,
    initialState,
  );
  const fieldErrors = state.fieldErrors;

  if (state.success) {
    return (
      <div
        aria-live="polite"
        className="rounded-2xl border border-violet/15 bg-lavender p-5 sm:p-6"
        role="status"
      >
        <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-violet">
          You’re all set
        </p>
        <h2 className="mt-2 text-2xl font-extrabold tracking-[-0.04em] text-charcoal">
          Account created
        </h2>
        <p className="mt-2 text-sm leading-6 text-secondary">{state.message}</p>
        <Link
          className="mt-5 inline-flex min-h-11 items-center justify-center rounded-full bg-violet px-5 text-sm font-bold text-white transition-colors hover:bg-[#6247ed]"
          href="/login"
        >
          Continue to login
        </Link>
      </div>
    );
  }

  return (
    <>
      {state.message ? (
        <p
          className="mb-5 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-800"
          role="alert"
        >
          {state.message}
        </p>
      ) : null}

      <form action={formAction} aria-busy={isPending} className="grid gap-5">
        <label className="grid gap-2 text-sm font-bold text-charcoal">
          Full name
          <input
            aria-describedby={fieldErrors?.name ? "register-name-error" : undefined}
            aria-invalid={Boolean(fieldErrors?.name)}
            autoComplete="name"
            className="min-h-12 rounded-2xl border border-border bg-white px-4 text-sm font-normal outline-none transition-colors placeholder:text-secondary/60 focus-visible:border-violet focus-visible:ring-2 focus-visible:ring-violet/30"
            name="name"
            placeholder="Your full name"
            required
            type="text"
          />
          {fieldErrors?.name ? (
            <span
              className="text-xs font-semibold text-red-700"
              id="register-name-error"
            >
              {fieldErrors.name}
            </span>
          ) : null}
        </label>

        <label className="grid gap-2 text-sm font-bold text-charcoal">
          Email address
          <input
            aria-describedby={
              fieldErrors?.email ? "register-email-error" : undefined
            }
            aria-invalid={Boolean(fieldErrors?.email)}
            autoComplete="email"
            className="min-h-12 rounded-2xl border border-border bg-white px-4 text-sm font-normal outline-none transition-colors placeholder:text-secondary/60 focus-visible:border-violet focus-visible:ring-2 focus-visible:ring-violet/30"
            name="email"
            placeholder="you@example.com"
            required
            type="email"
          />
          {fieldErrors?.email ? (
            <span
              className="text-xs font-semibold text-red-700"
              id="register-email-error"
            >
              {fieldErrors.email}
            </span>
          ) : null}
        </label>

        <label className="grid gap-2 text-sm font-bold text-charcoal">
          Password
          <input
            aria-describedby={
              fieldErrors?.password
                ? "register-password-error"
                : "register-password-hint"
            }
            aria-invalid={Boolean(fieldErrors?.password)}
            autoComplete="new-password"
            className="min-h-12 rounded-2xl border border-border bg-white px-4 text-sm font-normal outline-none transition-colors placeholder:text-secondary/60 focus-visible:border-violet focus-visible:ring-2 focus-visible:ring-violet/30"
            minLength={8}
            name="password"
            placeholder="At least 8 characters"
            required
            type="password"
          />
          {fieldErrors?.password ? (
            <span
              className="text-xs font-semibold text-red-700"
              id="register-password-error"
            >
              {fieldErrors.password}
            </span>
          ) : (
            <span
              className="text-xs font-normal text-secondary"
              id="register-password-hint"
            >
              Use at least 8 characters.
            </span>
          )}
        </label>

        <Button
          className="mt-1 w-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet"
          disabled={isPending}
          type="submit"
          variant="primary"
        >
          {isPending ? "Creating account…" : "Create account"}
        </Button>

        <p className="text-center text-sm text-secondary">
          Already have an account?{" "}
          <Link
            className="font-bold text-violet hover:underline"
            href="/login"
          >
            Log in
          </Link>
        </p>
      </form>
    </>
  );
}
