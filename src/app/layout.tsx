import type { Metadata } from "next";
import { Geist, Geist_Mono, Newsreader } from "next/font/google";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

// Geist — body/UI sans (skill: SF Pro Display / Geist Sans family).
// Newsreader — editorial serif for display headings (Lyon Text family).
// Geist Mono — code, IDs, keys, terminal chrome.
const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const newsreader = Newsreader({
  variable: "--font-newsreader",
  subsets: ["latin"],
  style: ["normal", "italic"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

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
    <html
      lang="en"
      className={`${geistSans.variable} ${newsreader.variable} ${geistMono.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-screen bg-background font-sans antialiased">
        <TooltipProvider delayDuration={300}>{children}</TooltipProvider>
        <Toaster position="bottom-right" richColors />
      </body>
    </html>
  );
}