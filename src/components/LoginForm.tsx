"use client";

import Link from "next/link";
import { useActionState } from "react";
import Button from "@/components/Button";
import { loginUser, type LoginState } from "@/app/actions/login";

interface LoginFormProps {
  callbackUrl: string;
  initialError: string | null;
}

export default function LoginForm({
  callbackUrl,
  initialError,
}: LoginFormProps) {
  const initialState: LoginState = { error: initialError };
  const [state, formAction, isPending] = useActionState(
    loginUser,
    initialState,
  );

  return (
    <form action={formAction} aria-busy={isPending} className="grid gap-5">
      <input name="callbackUrl" type="hidden" value={callbackUrl} />

      {state.error ? (
        <p
          className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-800"
          role="alert"
        >
          {state.error}
        </p>
      ) : null}

      <label className="grid gap-2 text-sm font-bold text-charcoal">
        Email address
        <input
          autoComplete="email"
          className="min-h-12 rounded-2xl border border-border bg-white px-4 text-sm font-normal outline-none transition-colors placeholder:text-secondary/60 focus-visible:border-violet focus-visible:ring-2 focus-visible:ring-violet/30"
          name="email"
          placeholder="you@example.com"
          required
          type="email"
        />
      </label>

      <label className="grid gap-2 text-sm font-bold text-charcoal">
        Password
        <input
          autoComplete="current-password"
          className="min-h-12 rounded-2xl border border-border bg-white px-4 text-sm font-normal outline-none transition-colors placeholder:text-secondary/60 focus-visible:border-violet focus-visible:ring-2 focus-visible:ring-violet/30"
          name="password"
          placeholder="Enter your password"
          required
          type="password"
        />
      </label>

      <Button
        className="mt-1 w-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet"
        disabled={isPending}
        type="submit"
        variant="primary"
      >
        {isPending ? "Logging in..." : "Log in"}
      </Button>

      <p className="text-center text-sm text-secondary">
        Don’t have an account?{" "}
        <Link className="font-bold text-violet hover:underline" href="/register">
          Create an account
        </Link>
      </p>
    </form>
  );
}
