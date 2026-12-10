"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface DeleteButtonProps {
  /** API endpoint to send DELETE to (e.g. /api/issues/DEMO-1) */
  endpoint: string;
  /** Message shown in the confirmation dialog */
  confirmMessage: string;
  /** Accessible label for the button */
  label: string;
  /** If set, navigate here after successful deletion */
  successRedirect?: string;
  className?: string;
  children: React.ReactNode;
}

export function DeleteButton({
  endpoint,
  confirmMessage,
  label,
  successRedirect,
  className,
  children,
}: DeleteButtonProps) {
  const router = useRouter();
  const [isDeleting, setIsDeleting] = useState(false);

  async function handleClick(e: React.MouseEvent) {
    // Prevent parent <Link> navigation when nested inside a card link
    e.preventDefault();
    e.stopPropagation();

    if (isDeleting) return;
    if (!window.confirm(confirmMessage)) return;

    setIsDeleting(true);
    try {
      const res = await fetch(endpoint, { method: "DELETE" });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        const message =
          typeof body?.error === "string" ? body.error : "Failed to delete";
        alert(message);
        return;
      }

      if (successRedirect) {
        router.push(successRedirect);
      }
      router.refresh();
    } catch {
      alert("Network error. Please try again.");
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={handleClick}
      disabled={isDeleting}
      className={className}
    >
      {isDeleting ? "Deleting…" : children}
    </button>
  );
}