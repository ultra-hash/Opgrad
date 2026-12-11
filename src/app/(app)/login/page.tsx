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
    <div className="mx-auto flex max-w-md flex-col px-4 py-16 sm:px-6 sm:py-24">
      <div className="mb-8 text-center">
        <h1 className="font-serif text-3xl font-medium tracking-[-0.02em] text-foreground sm:text-4xl">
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
  );
}