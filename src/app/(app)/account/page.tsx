import { redirect } from "next/navigation";
import type { Metadata } from "next";
import prisma from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { formatDate } from "@/lib/utils";
import { AccountProfileForm } from "@/components/account-profile-form";
import { AccountPasswordForm } from "@/components/account-password-form";

export const metadata: Metadata = {
  title: "Account",
};

export default async function AccountPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/account");
  }

  const account = await prisma.user.findUnique({
    where: { id: user.id },
    select: {
      id: true,
      name: true,
      email: true,
      avatarUrl: true,
      role: true,
      createdAt: true,
    },
  });
  if (!account) {
    redirect("/login?next=/account");
  }

  const roleLabel =
    account.role === "ADMIN" ? "Admin" : account.role === "GUEST" ? "Guest" : "Member";

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="font-serif text-2xl font-medium tracking-[-0.02em] sm:text-3xl">
        Account
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Your profile and sign-in credentials.
      </p>

      <div className="mt-8 space-y-6">
        {/* Summary */}
        <section className="rounded-xl border bg-card p-6">
          <div className="flex items-center gap-4">
            <span
              aria-hidden
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-muted text-lg font-medium text-foreground"
            >
              {account.name[0]}
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-lg font-semibold">{account.name}</h2>
              <p className="truncate text-sm text-muted-foreground" data-testid="account-email">
                {account.email}
              </p>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span
                  className="rounded-full border px-2 py-0.5"
                  data-testid="account-role"
                >
                  {roleLabel}
                </span>
                <span>Member since {formatDate(account.createdAt)}</span>
              </p>
            </div>
          </div>
        </section>

        {/* Profile */}
        <section className="rounded-xl border bg-card p-6">
          <h2 className="mb-1 text-lg font-semibold">Profile</h2>
          <p className="mb-4 text-sm text-muted-foreground">
            Your name shows up next to issues, comments, and sprints you
            create. Changing your email does not sign you out.
          </p>
          <AccountProfileForm name={account.name} email={account.email} />
        </section>

        {/* Password */}
        <section className="rounded-xl border bg-card p-6">
          <h2 className="mb-1 text-lg font-semibold">Password</h2>
          <p className="mb-4 text-sm text-muted-foreground">
            Use at least 8 characters. Other sessions stay signed in.
          </p>
          <AccountPasswordForm />
        </section>
      </div>
    </div>
  );
}