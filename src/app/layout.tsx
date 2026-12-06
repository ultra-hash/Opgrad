import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "OpenJira — Smarter Project Management",
    template: "%s | OpenJira",
  },
  description:
    "An open-source Jira alternative with a better user experience. Manage projects, track issues, and collaborate with your team.",
  keywords: [
    "jira",
    "project management",
    "issue tracking",
    "agile",
    "scrum",
    "kanban",
    "open source",
  ],
  authors: [{ name: "OpenJira Contributors" }],
  openGraph: {
    title: "OpenJira — Smarter Project Management",
    description:
      "An open-source Jira alternative with a better user experience.",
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
      <body className="min-h-screen bg-background antialiased">{children}</body>
    </html>
  );
}
