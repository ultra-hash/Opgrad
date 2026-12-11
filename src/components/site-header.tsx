import Link from "next/link";
import { RocketLaunchIcon } from "@phosphor-icons/react/ssr";
import { getCurrentUser } from "@/lib/auth";
import { LogoutButton } from "@/components/logout-button";

export async function SiteHeader() {
  const user = await getCurrentUser();

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="flex items-center gap-2 text-sm font-semibold text-foreground"
        >
          <RocketLaunchIcon className="h-4 w-4" weight="fill" aria-hidden />
          <span>Opgrad</span>
        </Link>

        <nav className="flex items-center gap-2" aria-label="User menu">
          {user ? (
            <>
              <span className="flex items-center gap-2 text-sm">
                <span
                  aria-hidden
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-muted text-xs font-medium text-foreground"
                >
                  {user.name[0]}
                </span>
                <span
                  className="hidden font-medium sm:inline"
                  data-testid="current-user"
                >
                  {user.name}
                </span>
              </span>
              <LogoutButton />
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                className="rounded-md bg-primary px-3.5 py-1.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
              >
                Sign up
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}