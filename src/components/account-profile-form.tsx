"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const profileSchema = z.object({
  name: z
    .string()
    .min(1, "Name is required")
    .max(100, "Name must be at most 100 characters"),
  email: z.email("Invalid email address"),
});

type ProfileValues = z.infer<typeof profileSchema>;

interface AccountProfileFormProps {
  name: string;
  email: string;
}

export function AccountProfileForm({ name, email }: AccountProfileFormProps) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name, email },
  });

  async function onSubmit(data: ProfileValues) {
    setServerError(null);
    setSaved(false);
    try {
      const res = await fetch("/api/account", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: data.name, email: data.email }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        setServerError(
          typeof body?.error === "string" ? body.error : "Failed to save profile"
        );
        return;
      }
      setSaved(true);
      router.refresh();
    } catch {
      setServerError("Network error. Please try again.");
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" data-testid="account-profile-form">
      <div>
        <Label htmlFor="account-name" className="mb-1.5 block">
          Name
        </Label>
        <Input
          id="account-name"
          aria-invalid={!!errors.name}
          {...register("name")}
        />
        {errors.name && (
          <p className="mt-1 text-xs text-danger">{errors.name.message}</p>
        )}
      </div>

      <div>
        <Label htmlFor="account-email" className="mb-1.5 block">
          Email
        </Label>
        <Input
          id="account-email"
          type="email"
          aria-invalid={!!errors.email}
          {...register("email")}
        />
        {errors.email && (
          <p className="mt-1 text-xs text-danger">{errors.email.message}</p>
        )}
      </div>

      {serverError && (
        <p className="text-sm text-danger" role="alert" data-testid="form-error">
          {serverError}
        </p>
      )}
      {saved && (
        <p className="text-sm text-success" data-testid="profile-saved">
          Profile saved.
        </p>
      )}

      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Saving…" : "Save Profile"}
      </Button>
    </form>
  );
}