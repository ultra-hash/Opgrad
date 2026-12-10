"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

const settingsSchema = z.object({
  name: z.string().min(1, "Name is required").max(200),
  description: z.string().max(1000),
  icon: z.string().max(50),
});

type SettingsValues = z.infer<typeof settingsSchema>;

interface ProjectSettingsFormProps {
  projectId: string;
  projectKey: string;
  projectName: string;
  description: string | null;
  icon: string | null;
  canEdit: boolean;
}

export function ProjectSettingsForm({
  projectId,
  projectKey,
  projectName,
  description,
  icon,
  canEdit,
}: ProjectSettingsFormProps) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SettingsValues>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      name: projectName,
      description: description ?? "",
      icon: icon ?? "",
    },
  });

  async function onSubmit(data: SettingsValues) {
    setServerError(null);
    setSaved(false);
    try {
      const res = await fetch(`/api/projects/${projectId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: data.name,
          description: data.description || null,
          icon: data.icon || null,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        setServerError(
          typeof body?.error === "string" ? body.error : "Failed to save settings"
        );
        return;
      }
      setSaved(true);
      router.refresh();
    } catch {
      setServerError("Network error. Please try again.");
    }
  }

  if (!canEdit) {
    return (
      <dl className="space-y-3 text-sm" data-testid="project-settings">
        <div>
          <dt className="text-muted-foreground">Name</dt>
          <dd className="font-medium">{projectName}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Key</dt>
          <dd className="font-mono">{projectKey}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Description</dt>
          <dd>{description || "—"}</dd>
        </div>
        <p className="text-xs text-muted-foreground">
          Sign in to edit project settings.
        </p>
      </dl>
    );
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="space-y-4"
      data-testid="project-settings"
    >
      <div className="grid gap-6 sm:grid-cols-[80px_1fr]">
        <div>
          <label
            htmlFor="icon"
            className="mb-1.5 block text-sm font-medium text-foreground"
          >
            Icon
          </label>
          <input
            id="icon"
            className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-primary"
            {...register("icon")}
          />
          {errors.icon && (
            <p className="mt-1 text-xs text-red-600">{errors.icon.message}</p>
          )}
        </div>
        <div>
          <label
            htmlFor="name"
            className="mb-1.5 block text-sm font-medium text-foreground"
          >
            Name
          </label>
          <input
            id="name"
            className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-primary"
            {...register("name")}
          />
          {errors.name && (
            <p className="mt-1 text-xs text-red-600">{errors.name.message}</p>
          )}
        </div>
      </div>

      <div>
        <label
          htmlFor="description"
          className="mb-1.5 block text-sm font-medium text-foreground"
        >
          Description
        </label>
        <textarea
          id="description"
          rows={3}
          className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-primary"
          {...register("description")}
        />
        {errors.description && (
          <p className="mt-1 text-xs text-red-600">{errors.description.message}</p>
        )}
      </div>

      <div>
        <label className="mb-1.5 block text-sm font-medium text-foreground">
          Key
        </label>
        <p className="text-sm text-muted-foreground">
          <span className="font-mono">{projectKey}</span> — the key cannot be
          changed after creation.
        </p>
      </div>

      {serverError && (
        <p className="text-sm text-red-600" role="alert">
          {serverError}
        </p>
      )}
      {saved && (
        <p className="text-sm text-green-600" data-testid="settings-saved">
          Settings saved.
        </p>
      )}

      <button
        type="submit"
        disabled={isSubmitting}
        className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
      >
        {isSubmitting ? "Saving…" : "Save Settings"}
      </button>
    </form>
  );
}