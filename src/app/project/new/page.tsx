"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { createProjectSchema, type CreateProjectInput } from "@/types";

// ─── Page ────────────────────────────────────────────────────────────────────

export default function NewProjectPage() {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CreateProjectInput>({
    resolver: zodResolver(createProjectSchema),
    defaultValues: { key: "", name: "", description: "", icon: "" },
  });

  async function onSubmit(data: CreateProjectInput) {
    setServerError(null);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key: data.key,
          name: data.name,
          description: data.description || undefined,
          icon: data.icon || undefined,
        }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => null);
        const message = Array.isArray(body?.error)
          ? body.error.map((e: { message: string }) => e.message).join(", ")
          : body?.error || "Failed to create project";
        setServerError(message);
        return;
      }

      // Project detail page doesn't exist yet — go home where the new
      // project appears first (sorted by updatedAt desc).
      router.push("/");
    } catch {
      setServerError("Network error. Please try again.");
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Breadcrumb */}
      <Link
        href="/"
        className="text-sm text-muted-foreground hover:text-foreground"
      >
        ← Back to Projects
      </Link>

      <div className="mt-4 mb-8">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Create New Project
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Projects group related issues. Pick a short unique key (like{" "}
          <span className="font-mono">PROJ</span>) used in issue IDs.
        </p>
      </div>

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="space-y-6 rounded-lg border bg-card p-6"
        noValidate
      >
        {serverError && (
          <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/40 dark:bg-red-900/20 dark:text-red-300">
            {serverError}
          </div>
        )}

        {/* Name */}
        <div>
          <label
            htmlFor="name"
            className="mb-1.5 block text-sm font-medium text-foreground"
          >
            Project Name <span className="text-red-500">*</span>
          </label>
          <input
            id="name"
            type="text"
            placeholder="e.g. Website Redesign"
            className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-primary"
            {...register("name")}
          />
          {errors.name && (
            <p className="mt-1 text-xs text-red-600 dark:text-red-400">
              {errors.name.message}
            </p>
          )}
        </div>

        {/* Key */}
        <div>
          <label
            htmlFor="key"
            className="mb-1.5 block text-sm font-medium text-foreground"
          >
            Project Key <span className="text-red-500">*</span>
          </label>
          <input
            id="key"
            type="text"
            placeholder="e.g. WEB"
            maxLength={10}
            className="w-full rounded-md border bg-background px-3 py-2 font-mono text-sm uppercase outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-primary"
            {...register("key")}
          />
          <p className="mt-1 text-xs text-muted-foreground">
            2–10 characters. Issues will be numbered like{" "}
            <span className="font-mono">
              {`{KEY}-1`}
            </span>
            .
          </p>
          {errors.key && (
            <p className="mt-1 text-xs text-red-600 dark:text-red-400">
              {errors.key.message}
            </p>
          )}
        </div>

        {/* Icon */}
        <div>
          <label
            htmlFor="icon"
            className="mb-1.5 block text-sm font-medium text-foreground"
          >
            Icon <span className="text-xs text-muted-foreground">(optional)</span>
          </label>
          <input
            id="icon"
            type="text"
            placeholder="e.g. 🚀"
            className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-primary"
            {...register("icon")}
          />
          {errors.icon && (
            <p className="mt-1 text-xs text-red-600 dark:text-red-400">
              {errors.icon.message}
            </p>
          )}
        </div>

        {/* Description */}
        <div>
          <label
            htmlFor="description"
            className="mb-1.5 block text-sm font-medium text-foreground"
          >
            Description{" "}
            <span className="text-xs text-muted-foreground">(optional)</span>
          </label>
          <textarea
            id="description"
            rows={4}
            placeholder="What is this project about?"
            className="w-full resize-none rounded-md border bg-background px-3 py-2 text-sm outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-primary"
            {...register("description")}
          />
          {errors.description && (
            <p className="mt-1 text-xs text-red-600 dark:text-red-400">
              {errors.description.message}
            </p>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-3 border-t pt-4">
          <Link
            href="/"
            className="rounded-md px-4 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={isSubmitting}
            className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
          >
            {isSubmitting ? "Creating…" : "Create Project"}
          </button>
        </div>
      </form>
    </div>
  );
}