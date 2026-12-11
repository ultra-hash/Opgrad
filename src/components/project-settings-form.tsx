"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { GlobeHemisphereWestIcon, LockIcon } from "@phosphor-icons/react/ssr";
import { z } from "zod";

const settingsSchema = z.object({
  name: z.string().min(1, "Name is required").max(200),
  description: z.string().max(1000),
  icon: z.string().max(50),
});

type SettingsValues = z.infer<typeof settingsSchema>;

function VisibilityOption({
  testId,
  icon,
  title,
  description,
  selected,
  onSelect,
}: {
  testId: string;
  icon: React.ReactNode;
  title: string;
  description: string;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      data-testid={testId}
      onClick={onSelect}
      className={`flex cursor-pointer items-start gap-2 rounded-md border p-3 text-left text-sm transition-colors ${
        selected
          ? "border-primary bg-primary/10"
          : "hover:bg-muted/50"
      }`}
    >
      {icon}
      <span>
        <span className="font-medium">{title}</span>
        <span className="block text-xs text-muted-foreground">{description}</span>
      </span>
    </button>
  );
}

interface ProjectSettingsFormProps {
  projectId: string;
  projectKey: string;
  projectName: string;
  description: string | null;
  icon: string | null;
  isPublic: boolean;
  canEdit: boolean;
}

export function ProjectSettingsForm({
  projectId,
  projectKey,
  projectName,
  description,
  icon,
  isPublic,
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

  // Visibility is managed outside react-hook-form (not a text input)
  const [visibility, setVisibility] = useState(isPublic);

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
          isPublic: visibility,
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
        <div>
          <dt className="text-muted-foreground">Visibility</dt>
          <dd className="font-medium">
            {isPublic ? "Public — visible to anyone" : "Private — members and admins only"}
          </dd>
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
            <p className="mt-1 text-xs text-danger">{errors.icon.message}</p>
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
            <p className="mt-1 text-xs text-danger">{errors.name.message}</p>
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
          <p className="mt-1 text-xs text-danger">{errors.description.message}</p>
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

      <fieldset data-testid="visibility-fieldset">
        <legend className="mb-1.5 block text-sm font-medium text-foreground">
          Visibility
        </legend>
        <div className="grid gap-2 sm:grid-cols-2">
          <VisibilityOption
            testId="visibility-public"
            icon={<GlobeHemisphereWestIcon className="mt-0.5 h-4 w-4" aria-hidden />}
            title="Public"
            description="Visible to anyone, including visitors who are not signed in."
            selected={visibility}
            onSelect={() => setVisibility(true)}
          />
          <VisibilityOption
            testId="visibility-private"
            icon={<LockIcon className="mt-0.5 h-4 w-4" aria-hidden />}
            title="Private"
            description="Visible only to project members and site admins."
            selected={!visibility}
            onSelect={() => setVisibility(false)}
          />
        </div>
      </fieldset>

      {serverError && (
        <p className="text-sm text-danger" role="alert">
          {serverError}
        </p>
      )}
      {saved && (
        <p className="text-sm text-success" data-testid="settings-saved">
          Settings saved.
        </p>
      )}

      <button
        type="submit"
        disabled={isSubmitting}
        className="rounded-md bg-primary px-5 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-50"
      >
        {isSubmitting ? "Saving…" : "Save Settings"}
      </button>
    </form>
  );
}