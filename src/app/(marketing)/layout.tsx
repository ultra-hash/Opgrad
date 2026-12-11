import Link from "next/link";
import { Rocket } from "lucide-react";
import { GitHubIcon } from "@/components/github-icon";

const GITHUB_URL = "https://github.com/opgrad/opgrad";

// Marketing shell for the landing page. Intentionally dark and
// self-contained (zinc palette + single blue accent) so it looks the
// same regardless of the app's light/dark theme setting.
export default function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-400 antialiased [color-scheme:dark]">
      {/* ─── Header ─────────────────────────────────────────────────── */}
      <header className="sticky top-0 z-50 border-b border-zinc-800/60 bg-zinc-950/80 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-2 text-sm font-semibold text-zinc-100"
          >
            <Rocket className="h-4 w-4 text-blue-500" aria-hidden />
            Opgrad
          </Link>

          <nav
            className="hidden items-center gap-6 text-sm md:flex"
            aria-label="Main"
          >
            <a href="#features" className="transition-colors hover:text-zinc-100">
              Features
            </a>
            <a href="#quickstart" className="transition-colors hover:text-zinc-100">
              Quick start
            </a>
            <a href="#open-source" className="transition-colors hover:text-zinc-100">
              Open source
            </a>
          </nav>

          <div className="flex items-center gap-1 sm:gap-2">
            <Link
              href={GITHUB_URL}
              className="hidden rounded-md p-2 text-zinc-400 transition-colors hover:text-zinc-100 sm:block"
              aria-label="Opgrad on GitHub"
            >
              <GitHubIcon className="h-4 w-4" />
            </Link>
            <Link
              href="/login"
              className="rounded-md px-3 py-1.5 text-sm font-medium transition-colors hover:text-zinc-100"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="rounded-full bg-blue-600 px-3.5 py-1.5 text-sm font-medium text-white transition-colors hover:bg-blue-500"
            >
              Get started
            </Link>
          </div>
        </div>
      </header>

      {children}

      {/* ─── Footer ─────────────────────────────────────────────────── */}
      <footer className="border-t border-zinc-800/60">
        <div className="mx-auto max-w-6xl px-4 pb-8 pt-12 sm:px-6">
          <div className="grid gap-10 sm:grid-cols-[1.5fr_1fr_1fr]">
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
                <Rocket className="h-4 w-4 text-blue-500" aria-hidden />
                Opgrad
              </div>
              <p className="mt-3 max-w-xs text-sm leading-relaxed text-zinc-500">
                Open-source project management — issues, sprints, boards, and
                releases in one fast, self-hosted tool.
              </p>
              <p className="mt-4 font-mono text-[11px] text-zinc-600">
                MIT licensed · free forever
              </p>
            </div>
            <nav aria-label="Product">
              <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-zinc-600">
                Product
              </p>
              <ul className="mt-3 space-y-2 text-sm">
                <li>
                  <a href="#features" className="transition-colors hover:text-zinc-200">
                    Features
                  </a>
                </li>
                <li>
                  <a href="#quickstart" className="transition-colors hover:text-zinc-200">
                    Quick start
                  </a>
                </li>
                <li>
                  <a href="#open-source" className="transition-colors hover:text-zinc-200">
                    Open source
                  </a>
                </li>
              </ul>
            </nav>
            <nav aria-label="Project">
              <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-zinc-600">
                Project
              </p>
              <ul className="mt-3 space-y-2 text-sm">
                <li>
                  <a href={GITHUB_URL} className="transition-colors hover:text-zinc-200">
                    GitHub
                  </a>
                </li>
                <li>
                  <Link href="/login" className="transition-colors hover:text-zinc-200">
                    Sign in
                  </Link>
                </li>
                <li>
                  <Link href="/register" className="transition-colors hover:text-zinc-200">
                    Get started
                  </Link>
                </li>
              </ul>
            </nav>
          </div>
          <div className="mt-10 flex flex-col items-start justify-between gap-2 border-t border-zinc-800/60 pt-6 font-mono text-[11px] text-zinc-600 sm:flex-row sm:items-center">
            <p>© {new Date().getFullYear()} Opgrad contributors</p>
            <p>Next.js · PostgreSQL · Prisma</p>
          </div>
        </div>
      </footer>
    </div>
  );
}