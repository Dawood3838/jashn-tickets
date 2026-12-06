import type { Metadata } from "next";
import { Suspense } from "react";
import LoginForm from "@/components/LoginForm";
import { getSafeCallbackUrl } from "@/lib/safe-callback-url";

interface LoginPageProps {
  searchParams: Promise<{
    callbackUrl?: string | string[];
    error?: string | string[];
  }>;
}

export const metadata: Metadata = {
  title: "Log In",
  description: "Log in to your Jashn Tickets account.",
};

async function LoginFormFromSearchParams({
  searchParams,
}: LoginPageProps) {
  const params = await searchParams;
  const initialError =
    params.error === "CredentialsSignin"
      ? "Email or password is incorrect."
      : null;
  const callbackUrl = getSafeCallbackUrl(params.callbackUrl);

  return (
    <LoginForm callbackUrl={callbackUrl} initialError={initialError} />
  );
}

function LoginFormFallback() {
  return (
    <div
      aria-busy="true"
      className="rounded-2xl bg-lavender p-5 text-sm font-semibold text-secondary"
      role="status"
    >
      Preparing the login form…
    </div>
  );
}

export default function LoginPage({ searchParams }: LoginPageProps) {
  return (
    <div className="bg-lavender">
      <div className="mx-auto w-[min(100%-2.5rem,1000px)] py-10 sm:py-16">
        <header className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-violet">
            Welcome back
          </p>
          <h1 className="mt-4 text-[clamp(2.75rem,7vw,5rem)] font-extrabold leading-[0.95] tracking-[-0.07em] text-charcoal">
            Your next story awaits.
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-base leading-7 text-secondary sm:text-lg">
            Log in to continue planning your next city experience.
          </p>
        </header>

        <section
          aria-labelledby="login-heading"
          className="mx-auto mt-10 max-w-xl rounded-[2rem] bg-white p-6 shadow-[0_12px_30px_rgba(115,87,255,0.08)] sm:p-9"
        >
          <h2
            className="text-2xl font-extrabold tracking-[-0.04em] text-charcoal"
            id="login-heading"
          >
            Log in to your account
          </h2>
          <p className="mt-2 text-sm leading-6 text-secondary">
            Enter the email and password associated with your account.
          </p>
          <div className="mt-7">
            <Suspense fallback={<LoginFormFallback />}>
              <LoginFormFromSearchParams searchParams={searchParams} />
            </Suspense>
          </div>
        </section>
      </div>
    </div>
  );
}
