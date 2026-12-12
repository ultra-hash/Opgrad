"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  DotsThreeVerticalIcon,
  PencilSimpleIcon,
  TrashIcon,
} from "@phosphor-icons/react/ssr";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface IssueOptionsMenuProps {
  displayId: string;
  /** Project key, used to redirect after a successful delete */
  projectKey: string;
  /** Prefill values for the edit dialog */
  initial: {
    title: string;
    description: string;
    labels: string[];
    storyPoints: number | null;
    /** ISO datetime string, or null when unset */
    dueDate: string | null;
  };
}

/** yyyy-mm-dd for <input type="date"> from an ISO datetime string */
function toDateInput(iso: string | null): string {
  return iso ? iso.slice(0, 10) : "";
}

/**
 * Kebab menu in the top-right corner of the Details card. Holds the
 * per-issue actions that don't fit inline: edit (dialog form for the
 * fields that aren't inline-editable) and delete (confirmation dialog).
 */
export function IssueOptionsMenu({
  displayId,
  projectKey,
  initial,
}: IssueOptionsMenuProps) {
  const router = useRouter();
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Edit dialog state — fields that are not editable inline on the page
  const [title, setTitle] = useState(initial.title);
  const [description, setDescription] = useState(initial.description);
  const [labelsText, setLabelsText] = useState(initial.labels.join(", "));
  const [storyPoints, setStoryPoints] = useState(
    initial.storyPoints != null ? String(initial.storyPoints) : ""
  );
  const [dueDate, setDueDate] = useState(toDateInput(initial.dueDate));

  async function handleSave() {
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      toast.error("Title is required");
      return;
    }
    if (
      storyPoints !== "" &&
      (!/^\d+$/.test(storyPoints) || Number(storyPoints) <= 0)
    ) {
      toast.error("Story points must be a positive whole number");
      return;
    }

    setIsSaving(true);
    try {
      const res = await fetch(`/api/issues/${displayId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: trimmedTitle,
          description,
          labels: labelsText
            .split(",")
            .map((label) => label.trim())
            .filter(Boolean),
          storyPoints: storyPoints === "" ? null : Number(storyPoints),
          dueDate: dueDate
            ? new Date(`${dueDate}T00:00:00.000Z`).toISOString()
            : null,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        toast.error(
          typeof body?.error === "string" ? body.error : "Failed to update issue"
        );
        return;
      }
      toast.success("Issue updated");
      setEditOpen(false);
      router.refresh();
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete() {
    if (isDeleting) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/issues/${displayId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        toast.error(
          typeof body?.error === "string" ? body.error : "Failed to delete"
        );
        setDeleteOpen(false);
        return;
      }
      setDeleteOpen(false);
      router.push(`/project/${projectKey}`);
      router.refresh();
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={`Options for ${displayId}`}
            data-testid="issue-options-trigger"
            className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <DotsThreeVerticalIcon className="h-4 w-4" aria-hidden />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuItem
            data-testid="menu-edit-issue"
            onSelect={() => setEditOpen(true)}
          >
            <PencilSimpleIcon className="h-4 w-4" aria-hidden />
            Edit issue
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            data-testid="menu-delete-issue"
            variant="destructive"
            onSelect={() => setDeleteOpen(true)}
          >
            <TrashIcon className="h-4 w-4" aria-hidden />
            Delete issue
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Edit dialog — title, description, labels, story points, due date */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit {displayId}</DialogTitle>
            <DialogDescription>
              Update the details that aren&apos;t editable inline.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="edit-issue-title">Title</Label>
              <Input
                id="edit-issue-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                data-testid="edit-issue-title"
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="edit-issue-description">Description</Label>
              <Textarea
                id="edit-issue-description"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                data-testid="edit-issue-description"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-1.5">
                <Label htmlFor="edit-issue-labels">Labels</Label>
                <Input
                  id="edit-issue-labels"
                  value={labelsText}
                  onChange={(e) => setLabelsText(e.target.value)}
                  placeholder="comma, separated"
                  data-testid="edit-issue-labels"
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="edit-issue-points">Story points</Label>
                <Input
                  id="edit-issue-points"
                  type="number"
                  min={1}
                  value={storyPoints}
                  onChange={(e) => setStoryPoints(e.target.value)}
                  data-testid="edit-issue-points"
                />
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="edit-issue-due">Due date</Label>
              <Input
                id="edit-issue-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                data-testid="edit-issue-due"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)}>
              Cancel
            </Button>
            <Button
              data-testid="save-issue-changes"
              disabled={isSaving}
              onClick={handleSave}
            >
              {isSaving ? "Saving…" : "Save changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete confirmation</AlertDialogTitle>
            <AlertDialogDescription>
              {`Delete issue ${displayId}?\n\nThis permanently deletes the issue and all of its comments and sub-tasks. This cannot be undone.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              data-testid="confirm-dialog-action"
              disabled={isDeleting}
              onClick={(e) => {
                e.preventDefault();
                handleDelete();
              }}
            >
              {isDeleting ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}