import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth";
import { NewProjectForm } from "@/components/new-project-form";

export const metadata: Metadata = {
  title: "New Project",
};

export default async function NewProjectPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/project/new");
  }
  // Only site admins may create projects
  if (user.role !== "ADMIN") {
    redirect("/dashboard");
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Breadcrumb */}
      <Link
        href="/dashboard"
        className="text-sm text-muted-foreground hover:text-foreground"
      >
        ← Back to Projects
      </Link>

      <div className="mt-4 mb-8">
        <h1 className="font-serif text-2xl font-medium tracking-[-0.02em] sm:text-3xl">
          Create New Project
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Projects group related issues. Pick a short unique key (like{" "}
          <span className="font-mono">PROJ</span>) used in issue IDs.
        </p>
      </div>

      <NewProjectForm />
    </div>
  );
}