import { SiteHeader } from "@/components/site-header";

// Authenticated app shell — used by the dashboard, projects, issues,
// and auth pages. The marketing/landing pages live in the (marketing)
// route group and get their own header + footer instead.
export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <SiteHeader />
      {children}
    </>
  );
}