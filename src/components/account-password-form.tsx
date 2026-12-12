"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(100),
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

type PasswordValues = z.infer<typeof passwordSchema>;

export function AccountPasswordForm() {
  const [serverError, setServerError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<PasswordValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  });

  async function onSubmit(data: PasswordValues) {
    setServerError(null);
    setSaved(false);
    try {
      const res = await fetch("/api/account/password", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: data.currentPassword,
          newPassword: data.newPassword,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        setServerError(
          typeof body?.error === "string" ? body.error : "Failed to change password"
        );
        return;
      }
      reset({ currentPassword: "", newPassword: "", confirmPassword: "" });
      setSaved(true);
    } catch {
      setServerError("Network error. Please try again.");
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" data-testid="account-password-form">
      <div>
        <Label htmlFor="current-password" className="mb-1.5 block">
          Current password
        </Label>
        <Input
          id="current-password"
          type="password"
          aria-invalid={!!errors.currentPassword}
          {...register("currentPassword")}
        />
        {errors.currentPassword && (
          <p className="mt-1 text-xs text-danger">
            {errors.currentPassword.message}
          </p>
        )}
      </div>

      <div>
        <Label htmlFor="new-password" className="mb-1.5 block">
          New password
        </Label>
        <Input
          id="new-password"
          type="password"
          aria-invalid={!!errors.newPassword}
          {...register("newPassword")}
        />
        {errors.newPassword && (
          <p className="mt-1 text-xs text-danger">{errors.newPassword.message}</p>
        )}
      </div>

      <div>
        <Label htmlFor="confirm-password" className="mb-1.5 block">
          Confirm new password
        </Label>
        <Input
          id="confirm-password"
          type="password"
          aria-invalid={!!errors.confirmPassword}
          {...register("confirmPassword")}
        />
        {errors.confirmPassword && (
          <p className="mt-1 text-xs text-danger">
            {errors.confirmPassword.message}
          </p>
        )}
      </div>

      {serverError && (
        <p className="text-sm text-danger" role="alert" data-testid="form-error">
          {serverError}
        </p>
      )}
      {saved && (
        <p className="text-sm text-success" data-testid="password-saved">
          Password changed.
        </p>
      )}

      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Changing…" : "Change Password"}
      </Button>
    </form>
  );
}