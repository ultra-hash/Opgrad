import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth";
import { LoginForm } from "@/components/login-form";

export const metadata: Metadata = {
  title: "Sign in",
};

/** Only allow relative, same-site redirect targets (no open redirects). */
function safeNextPath(next: string | string[] | undefined): string {
  const value = Array.isArray(next) ? next[0] : next;
  if (value && value.startsWith("/") && !value.startsWith("//")) return value;
  return "/dashboard";
}

interface PageProps {
  searchParams: Promise<{ next?: string }>;
}

export default async function LoginPage({ searchParams }: PageProps) {
  const user = await getCurrentUser();
  if (user) redirect("/dashboard");

  const { next } = await searchParams;
  const nextPath = safeNextPath(next);

  return (
    <div className="relative overflow-hidden">
      {/* Grid backdrop + glow, matching the landing hero */}
      <div
        aria-hidden
        className="absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.035)_1px,transparent_1px)] bg-[size:56px_56px] [mask-image:radial-gradient(ellipse_70%_60%_at_50%_0%,black_20%,transparent_100%)]"
      />
      <div
        aria-hidden
        className="absolute -top-32 left-1/2 h-72 w-[42rem] -translate-x-1/2 rounded-full bg-blue-600/15 blur-[110px]"
      />

      <div className="relative mx-auto flex max-w-md flex-col px-4 py-16 sm:px-6 sm:py-24">
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold tracking-[-0.03em] text-foreground sm:text-4xl">
            Welcome back
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Sign in to your Opgrad account.
          </p>
        </div>

        <LoginForm nextPath={nextPath} />

        <p className="mt-6 text-center font-mono text-xs text-muted-foreground">
          Demo accounts: admin@opgrad.dev / dev@opgrad.dev / designer@opgrad.dev
          — password: <span className="text-foreground">password</span>
        </p>

        <p className="mt-2 text-center text-sm text-muted-foreground sm:hidden">
          <Link href="/dashboard" className="hover:text-foreground">
            ← Back to Projects
          </Link>
        </p>
      </div>
    </div>
  );
}