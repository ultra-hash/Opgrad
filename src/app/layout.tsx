import type { Metadata } from "next";
import "./globals.css";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = {
  title: {
    default: "Opgrad — Smarter Project Management",
    template: "%s | Opgrad",
  },
  description:
    "An open-source project management tool with a better user experience. Manage projects, track issues, and collaborate with your team.",
  keywords: [
    "project management",
    "issue tracking",
    "agile",
    "scrum",
    "kanban",
    "open source",
  ],
  authors: [{ name: "Opgrad Contributors" }],
  openGraph: {
    title: "Opgrad — Smarter Project Management",
    description:
      "An open-source project management tool with a better user experience.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen bg-background antialiased">
        <SiteHeader />
        {children}
      </body>
    </html>
  );
}
