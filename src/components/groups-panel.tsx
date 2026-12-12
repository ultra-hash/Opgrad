"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { XIcon } from "@phosphor-icons/react/ssr";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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

export interface GroupData {
  id: string;
  name: string;
  description: string | null;
  isDefault: boolean;
  members: { id: string; name: string }[];
}

/** Radix Select cannot use "" as an item value — sentinel for the placeholder */
const ADD_MEMBER = "__add_member__";

interface GroupCardProps {
  group: GroupData;
  /** All users of the app */
  users: { id: string; name: string }[];
  canEdit: boolean;
}

function GroupCard({ group, users, canEdit }: GroupCardProps) {
  const router = useRouter();
  const [selectedUserId, setSelectedUserId] = useState(ADD_MEMBER);
  const [isPending, setIsPending] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);

  const memberIds = new Set(group.members.map((m) => m.id));
  const availableUsers = users.filter((u) => !memberIds.has(u.id));
  const hasAvailable = availableUsers.length > 0;

  async function addMember(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedUserId || selectedUserId === ADD_MEMBER) return;
    setIsPending(true);
    try {
      const res = await fetch(`/api/groups/${group.id}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: selectedUserId }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        toast.error(
          typeof body?.error === "string" ? body.error : "Failed to add member"
        );
        return;
      }
      setSelectedUserId(ADD_MEMBER);
      router.refresh();
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setIsPending(false);
    }
  }

  async function removeMember() {
    if (!removeTarget) return;
    setIsPending(true);
    try {
      const res = await fetch(`/api/groups/${group.id}/members/${removeTarget.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        toast.error(
          typeof body?.error === "string" ? body.error : "Failed to remove member"
        );
        return;
      }
      setRemoveTarget(null);
      router.refresh();
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div className="rounded-md border p-3" data-testid={`group-${group.name}`}>
      <div className="flex items-center gap-2">
        <span className="text-sm font-medium">{group.name}</span>
        {group.isDefault && (
          <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
            default
          </span>
        )}
      </div>
      {group.description && (
        <p className="mt-0.5 text-xs text-muted-foreground">{group.description}</p>
      )}

      {group.members.length === 0 ? (
        <p className="mt-1.5 text-xs text-muted-foreground">No members</p>
      ) : (
        <ul className="mt-1.5 space-y-1">
          {group.members.map((m) => (
            <li key={m.id} className="flex items-center gap-1.5 text-xs">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-muted text-[9px] font-medium text-foreground">
                {m.name[0]}
              </span>
              <span>{m.name}</span>
              {canEdit && (
                <button
                  type="button"
                  aria-label={`Remove ${m.name} from ${group.name}`}
                  title={`Remove ${m.name}`}
                  onClick={() => setRemoveTarget({ id: m.id, name: m.name })}
                  disabled={isPending}
                  className="ml-auto rounded p-0.5 text-muted-foreground transition-colors hover:bg-danger-soft hover:text-danger disabled:opacity-50"
                >
                  <XIcon className="h-3.5 w-3.5" aria-hidden />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {canEdit && (
        <form onSubmit={addMember} className="mt-2 flex gap-1.5">
          <Select
            value={selectedUserId}
            onValueChange={setSelectedUserId}
            disabled={isPending || !hasAvailable}
          >
            <SelectTrigger
              aria-label={`Add member to ${group.name}`}
              size="sm"
              className="min-w-0 flex-1 text-xs"
            >
              <SelectValue>
                {hasAvailable ? "Add member…" : "No users to add"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ADD_MEMBER} disabled className="text-xs">
                {hasAvailable ? "Add member…" : "No users to add"}
              </SelectItem>
              {availableUsers.map((u) => (
                <SelectItem key={u.id} value={u.id} className="text-xs">
                  {u.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            type="submit"
            variant="outline"
            size="sm"
            disabled={isPending || !selectedUserId || selectedUserId === ADD_MEMBER}
          >
            Add
          </Button>
        </form>
      )}

      <AlertDialog
        open={!!removeTarget}
        onOpenChange={(open) => !open && setRemoveTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove member</AlertDialogTitle>
            <AlertDialogDescription>
              {removeTarget
                ? `Remove ${removeTarget.name} from "${group.name}"?`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              data-testid="confirm-dialog-action"
              onClick={(e) => {
                e.preventDefault();
                removeMember();
              }}
            >
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

interface GroupsPanelProps {
  groups: GroupData[];
  users: { id: string; name: string }[];
  /** Signed-in users can add/remove group members */
  canEdit: boolean;
}

export function GroupsPanel({ groups, users, canEdit }: GroupsPanelProps) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <h3 className="mb-2 text-sm font-semibold text-muted-foreground">Groups</h3>
      {groups.length === 0 ? (
        <p className="text-sm text-muted-foreground">No groups</p>
      ) : (
        <div className="space-y-2">
          {groups.map((group) => (
            <GroupCard key={group.id} group={group} users={users} canEdit={canEdit} />
          ))}
        </div>
      )}
    </div>
  );
}