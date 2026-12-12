import Link from "next/link";
import { RocketLaunchIcon, HouseSimpleIcon } from "@phosphor-icons/react/ssr";
import { getCurrentUser } from "@/lib/auth";
import { LogoutButton } from "@/components/logout-button";
import { Button } from "@/components/ui/button";

export async function SiteHeader() {
  const user = await getCurrentUser();

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          href={user ? "/dashboard" : "/"}
          className="flex items-center gap-2 text-sm font-semibold text-foreground"
        >
          <RocketLaunchIcon className="h-4 w-4" weight="fill" aria-hidden />
          <span>Opgrad</span>
        </Link>

        <nav className="flex items-center gap-2" aria-label="User menu">
          {user ? (
            <>
              <Button asChild variant="ghost" size="sm">
                <Link href="/dashboard">
                  <HouseSimpleIcon className="h-4 w-4" aria-hidden />
                  Dashboard
                </Link>
              </Button>
              <Link
                href="/account"
                aria-label="Account settings"
                className="flex items-center gap-2 rounded-md text-sm transition-colors hover:text-primary"
              >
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
              </Link>
              <LogoutButton />
            </>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm">
                <Link href="/login">Sign in</Link>
              </Button>
              <Button asChild size="sm">
                <Link href="/register">Sign up</Link>
              </Button>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}