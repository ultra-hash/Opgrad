import Link from "next/link";
import { RocketLaunchIcon } from "@phosphor-icons/react/ssr";
import { GitHubIcon } from "@/components/github-icon";
import { getCurrentUser } from "@/lib/auth";
import { LogoutButton } from "@/components/logout-button";

const GITHUB_URL = "https://github.com/ultra-hash/Opgrad";

// Marketing shell for the landing page. Warm monochrome, paper-white
// background, hairline borders, and a single near-black accent.
export default async function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  return (
    <div className="min-h-screen bg-background text-muted-foreground antialiased">
      {/* ─── Header ─────────────────────────────────────────────────── */}
      <header className="sticky top-0 z-50 border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-2 text-sm font-semibold text-foreground"
          >
            <RocketLaunchIcon className="h-4 w-4" weight="fill" aria-hidden />
            Opgrad
          </Link>

          <nav className="hidden items-center gap-6 text-sm md:flex" aria-label="Main">
            <a href="#features" className="transition-colors hover:text-foreground">
              Features
            </a>
            <a href="#quickstart" className="transition-colors hover:text-foreground">
              Quick start
            </a>
            <a href="#open-source" className="transition-colors hover:text-foreground">
              Open source
            </a>
          </nav>

          <div className="flex items-center gap-1 sm:gap-2">
            <Link
              href={GITHUB_URL}
              className="hidden rounded-md p-2 text-muted-foreground transition-colors hover:text-foreground sm:block"
              aria-label="Opgrad on GitHub"
            >
              <GitHubIcon className="h-4 w-4" />
            </Link>
            {user ? (
              <>
                <Link
                  href="/dashboard"
                  className="rounded-md px-3 py-1.5 text-sm font-medium transition-colors hover:text-foreground"
                >
                  Dashboard
                </Link>
                <span className="hidden items-center gap-2 sm:flex" title={user.name}>
                  <span
                    aria-hidden
                    className="flex h-7 w-7 items-center justify-center rounded-full bg-muted text-xs font-medium text-foreground"
                  >
                    {user.name[0]}
                  </span>
                  <span className="text-sm font-medium text-foreground">{user.name}</span>
                </span>
                <LogoutButton />
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-md px-3 py-1.5 text-sm font-medium transition-colors hover:text-foreground"
                >
                  Sign in
                </Link>
                <Link
                  href="/register"
                  className="rounded-md bg-primary px-3.5 py-1.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
                >
                  Get started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {children}

      {/* ─── Footer ─────────────────────────────────────────────────── */}
      <footer className="border-t border-border bg-footer">
        <div className="mx-auto max-w-6xl px-4 pb-8 pt-12 sm:px-6">
          <div className="grid gap-10 sm:grid-cols-[1.5fr_1fr_1fr]">
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <RocketLaunchIcon className="h-4 w-4" weight="fill" aria-hidden />
                Opgrad
              </div>
              <p className="mt-3 max-w-xs text-sm leading-relaxed">
                Open-source project management — issues, sprints, boards, and
                releases in one fast, self-hosted tool.
              </p>
              <p className="mt-4 font-mono text-[11px] text-muted-foreground">
                AGPL licensed · free forever
              </p>
            </div>
            <nav aria-label="Product">
              <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-muted-foreground">
                Product
              </p>
              <ul className="mt-3 space-y-2 text-sm">
                <li>
                  <a href="#features" className="transition-colors hover:text-foreground">
                    Features
                  </a>
                </li>
                <li>
                  <a href="#quickstart" className="transition-colors hover:text-foreground">
                    Quick start
                  </a>
                </li>
                <li>
                  <a href="#open-source" className="transition-colors hover:text-foreground">
                    Open source
                  </a>
                </li>
              </ul>
            </nav>
            <nav aria-label="Project">
              <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-muted-foreground">
                Project
              </p>
              <ul className="mt-3 space-y-2 text-sm">
                <li>
                  <a href={GITHUB_URL} className="transition-colors hover:text-foreground">
                    GitHub
                  </a>
                </li>
                {user ? (
                  <li>
                    <Link href="/dashboard" className="transition-colors hover:text-foreground">
                      Dashboard
                    </Link>
                  </li>
                ) : (
                  <>
                    <li>
                      <Link href="/login" className="transition-colors hover:text-foreground">
                        Sign in
                      </Link>
                    </li>
                    <li>
                      <Link href="/register" className="transition-colors hover:text-foreground">
                        Get started
                      </Link>
                    </li>
                  </>
                )}
              </ul>
            </nav>
          </div>
          <div className="mt-10 flex flex-col items-start justify-between gap-2 border-t border-border pt-6 font-mono text-[11px] text-muted-foreground sm:flex-row sm:items-center">
            <p>© {new Date().getFullYear()} Opgrad contributors</p>
            <p>Next.js · PostgreSQL · Prisma</p>
          </div>
        </div>
      </footer>
    </div>
  );
}