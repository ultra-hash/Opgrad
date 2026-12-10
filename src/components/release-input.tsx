"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface ReleaseInputProps {
  displayId: string;
  release: string | null;
  /** Signed-in users can edit; anonymous visitors see plain text */
  canEdit: boolean;
  className?: string;
}

export function ReleaseInput({ displayId, release, canEdit, className }: ReleaseInputProps) {
  const router = useRouter();
  const [value, setValue] = useState(release ?? "");
  const [isSaving, setIsSaving] = useState(false);

  if (!canEdit) {
    return <span className="text-sm">{release ?? "—"}</span>;
  }

  async function save(next: string) {
    const trimmed = next.trim();
    // Nothing changed — skip the request
    if (trimmed === (release ?? "")) {
      setValue(release ?? "");
      return;
    }
    setIsSaving(true);
    try {
      const res = await fetch(`/api/issues/${displayId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ release: trimmed || null }),
      });
      if (res.status === 401) {
        alert("Your session has expired. Please sign in again.");
        return;
      }
      if (!res.ok) {
        alert("Failed to update release. Please try again.");
        setValue(release ?? "");
        return;
      }
      router.refresh();
    } catch {
      alert("Network error. Please try again.");
      setValue(release ?? "");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <input
      type="text"
      aria-label={`Release for ${displayId}`}
      value={value}
      disabled={isSaving}
      placeholder="No release"
      onChange={(e) => setValue(e.target.value)}
      onBlur={() => save(value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          save(value);
        }
      }}
      className={
        className ??
        "w-32 rounded-md border bg-background px-1.5 py-1 text-sm outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-50"
      }
    />
  );
}