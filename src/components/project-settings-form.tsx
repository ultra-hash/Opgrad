"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { GlobeHemisphereWestIcon, LockIcon, UsersThreeIcon } from "@phosphor-icons/react/ssr";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { IconPicker } from "@/components/icon-picker";

const settingsSchema = z.object({
  name: z.string().min(1, "Name is required").max(200),
  description: z.string().max(1000),
});

type SettingsValues = z.infer<typeof settingsSchema>;

type ProjectVisibilityValue = "PUBLIC" | "ORGANIZATION" | "PRIVATE";

const VISIBILITY_SUMMARY: Record<ProjectVisibilityValue, string> = {
  PUBLIC: "Public — visible to anyone, read-only",
  ORGANIZATION: "Organization — visible to signed-in users, read-only",
  PRIVATE: "Private — members and admins only",
};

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
  visibility: ProjectVisibilityValue;
  canEdit: boolean;
}

export function ProjectSettingsForm({
  projectId,
  projectKey,
  projectName,
  description,
  icon,
  visibility: initialVisibility,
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
    },
  });

  // Visibility is managed outside react-hook-form (not a text input)
  const [visibility, setVisibility] = useState<ProjectVisibilityValue>(
    initialVisibility
  );
  // Same for the icon picker; legacy free-text values stay untouched until
  // the user picks something
  const [iconKey, setIconKey] = useState(icon ?? "");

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
          icon: iconKey || null,
          visibility,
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
          <dd className="font-medium">{VISIBILITY_SUMMARY[initialVisibility]}</dd>
        </div>
        <p className="text-xs text-muted-foreground">
          Only the project lead or a site admin can edit project settings.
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
      <div>
        <Label htmlFor="name" className="mb-1.5 block">
          Name
        </Label>
        <Input id="name" aria-invalid={!!errors.name} {...register("name")} />
        {errors.name && (
          <p className="mt-1 text-xs text-danger">{errors.name.message}</p>
        )}
      </div>

      <div>
        <Label className="mb-1.5 block">Icon</Label>
        <IconPicker value={iconKey} onChange={setIconKey} />
      </div>

      <div>
        <Label htmlFor="description" className="mb-1.5 block">
          Description
        </Label>
        <Textarea
          id="description"
          rows={3}
          className="resize-none"
          aria-invalid={!!errors.description}
          {...register("description")}
        />
        {errors.description && (
          <p className="mt-1 text-xs text-danger">{errors.description.message}</p>
        )}
      </div>

      <div>
        <Label className="mb-1.5 block">Key</Label>
        <p className="text-sm text-muted-foreground">
          <span className="font-mono">{projectKey}</span> — the key cannot be
          changed after creation.
        </p>
      </div>

      <fieldset data-testid="visibility-fieldset">
        <legend className="mb-1.5 block text-sm font-medium text-foreground">
          Visibility
        </legend>
        <div className="grid gap-2 sm:grid-cols-3">
          <VisibilityOption
            testId="visibility-public"
            icon={<GlobeHemisphereWestIcon className="mt-0.5 h-4 w-4" aria-hidden />}
            title="Public"
            description="Anyone can view, including visitors who are not signed in. View-only."
            selected={visibility === "PUBLIC"}
            onSelect={() => setVisibility("PUBLIC")}
          />
          <VisibilityOption
            testId="visibility-organization"
            icon={<UsersThreeIcon className="mt-0.5 h-4 w-4" aria-hidden />}
            title="Organization"
            description="Any signed-in user can view the project. View-only."
            selected={visibility === "ORGANIZATION"}
            onSelect={() => setVisibility("ORGANIZATION")}
          />
          <VisibilityOption
            testId="visibility-private"
            icon={<LockIcon className="mt-0.5 h-4 w-4" aria-hidden />}
            title="Private"
            description="Only project members can view and modify the project."
            selected={visibility === "PRIVATE"}
            onSelect={() => setVisibility("PRIVATE")}
          />
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          In every mode, site admins can view and manage the project.
        </p>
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

      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Saving…" : "Save Settings"}
      </Button>
    </form>
  );
}