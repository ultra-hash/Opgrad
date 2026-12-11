"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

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
  const [open, setOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  async function handleConfirm() {
    if (isDeleting) return;
    setIsDeleting(true);
    try {
      const res = await fetch(endpoint, { method: "DELETE" });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        const message =
          typeof body?.error === "string" ? body.error : "Failed to delete";
        toast.error(message);
        setOpen(false);
        return;
      }

      setOpen(false);
      if (successRedirect) {
        router.push(successRedirect);
      }
      router.refresh();
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <button
          type="button"
          aria-label={label}
          title={label}
          className={className}
        >
          {children}
        </button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete confirmation</AlertDialogTitle>
          <AlertDialogDescription>{confirmMessage}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            data-testid="confirm-dialog-action"
            disabled={isDeleting}
            onClick={(e) => {
              e.preventDefault();
              handleConfirm();
            }}
          >
            {isDeleting ? "Deleting…" : "Delete"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}