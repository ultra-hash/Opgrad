"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { createProjectSchema, type CreateProjectInput } from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";

export function NewProjectForm() {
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
        setServerError(res.status === 401 ? "Please sign in to create projects." : message);
        return;
      }

      // Project detail page doesn't exist yet — go to the dashboard
      // where the new project appears first (sorted by updatedAt desc).
      router.push("/dashboard");
    } catch {
      setServerError("Network error. Please try again.");
    }
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="space-y-6 rounded-xl border bg-card p-6"
      noValidate
    >
      {serverError && (
        <Alert variant="destructive">
          <AlertDescription>{serverError}</AlertDescription>
        </Alert>
      )}

      {/* Name */}
      <div>
        <Label htmlFor="name" className="mb-1.5 block">
          Project Name <span className="text-danger">*</span>
        </Label>
        <Input
          id="name"
          type="text"
          placeholder="e.g. Website Redesign"
          aria-invalid={!!errors.name}
          {...register("name")}
        />
        {errors.name && (
          <p className="mt-1 text-xs text-danger">{errors.name.message}</p>
        )}
      </div>

      {/* Key */}
      <div>
        <Label htmlFor="key" className="mb-1.5 block">
          Project Key <span className="text-danger">*</span>
        </Label>
        <Input
          id="key"
          type="text"
          placeholder="e.g. WEB"
          maxLength={10}
          className="font-mono uppercase"
          aria-invalid={!!errors.key}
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
          <p className="mt-1 text-xs text-danger">{errors.key.message}</p>
        )}
      </div>

      {/* Icon */}
      <div>
        <Label htmlFor="icon" className="mb-1.5 block">
          Icon <span className="text-xs text-muted-foreground">(optional)</span>
        </Label>
        <Input
          id="icon"
          type="text"
          placeholder="Shown next to the project name"
          aria-invalid={!!errors.icon}
          {...register("icon")}
        />
        {errors.icon && (
          <p className="mt-1 text-xs text-danger">{errors.icon.message}</p>
        )}
      </div>

      {/* Description */}
      <div>
        <Label htmlFor="description" className="mb-1.5 block">
          Description{" "}
          <span className="text-xs text-muted-foreground">(optional)</span>
        </Label>
        <Textarea
          id="description"
          rows={4}
          placeholder="What is this project about?"
          className="resize-none"
          aria-invalid={!!errors.description}
          {...register("description")}
        />
        {errors.description && (
          <p className="mt-1 text-xs text-danger">{errors.description.message}</p>
        )}
      </div>

      {/* Actions */}
      <div className="flex items-center justify-end gap-3 border-t pt-4">
        <Button asChild variant="ghost">
          <Link href="/dashboard">Cancel</Link>
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Creating…" : "Create Project"}
        </Button>
      </div>
    </form>
  );
}