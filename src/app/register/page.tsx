import type { Metadata } from "next";
import RegistrationForm from "@/components/RegistrationForm";

export const metadata: Metadata = {
  title: "Create an Account",
  description: "Create a Jashn Tickets account to plan your next experience.",
};

export default function RegisterPage() {
  return (
    <div className="bg-lavender">
      <div className="mx-auto w-[min(100%-2.5rem,1000px)] py-10 sm:py-16">
        <header className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-violet">
            Join Jashn Tickets
          </p>
          <h1 className="mt-4 text-[clamp(2.75rem,7vw,5rem)] font-extrabold leading-[0.95] tracking-[-0.07em] text-charcoal">
            Your next story starts here.
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-base leading-7 text-secondary sm:text-lg">
            Create an account and keep your next city experience within reach.
          </p>
        </header>

        <div className="mx-auto mt-10 grid max-w-4xl overflow-hidden rounded-[2rem] bg-white shadow-[0_12px_30px_rgba(115,87,255,0.08)] md:grid-cols-[0.9fr_1.1fr]">
          <aside className="relative overflow-hidden bg-violet p-6 text-white sm:p-9">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -right-4 -top-10 text-[10rem] font-black leading-none text-white/10"
            >
              ✦
            </span>
            <div className="relative">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-lime text-xl text-charcoal">
                J
              </span>
              <h2 className="mt-8 text-2xl font-extrabold leading-tight tracking-[-0.04em] sm:text-3xl">
                Find the moments worth showing up for.
              </h2>
              <p className="mt-4 text-sm leading-6 text-white/75">
                Discover events, choose your tickets, and make room for a
                little more jashn.
              </p>
              <p className="mt-8 text-xs font-extrabold uppercase tracking-[0.16em] text-lime">
                Discover · Choose · Celebrate
              </p>
            </div>
          </aside>

          <section
            aria-labelledby="registration-heading"
            className="p-6 sm:p-9"
          >
            <h2
              className="text-2xl font-extrabold tracking-[-0.04em] text-charcoal"
              id="registration-heading"
            >
              Create your account
            </h2>
            <p className="mt-2 text-sm leading-6 text-secondary">
              Enter your details to get started.
            </p>
            <div className="mt-7">
              <RegistrationForm />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
