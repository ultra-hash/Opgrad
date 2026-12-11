"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { XIcon } from "@phosphor-icons/react/ssr";

export interface GroupData {
  id: string;
  name: string;
  description: string | null;
  isDefault: boolean;
  members: { id: string; name: string }[];
}

interface GroupCardProps {
  group: GroupData;
  /** All users of the app */
  users: { id: string; name: string }[];
  canEdit: boolean;
}

function GroupCard({ group, users, canEdit }: GroupCardProps) {
  const router = useRouter();
  const [selectedUserId, setSelectedUserId] = useState("");
  const [isPending, setIsPending] = useState(false);

  const memberIds = new Set(group.members.map((m) => m.id));
  const availableUsers = users.filter((u) => !memberIds.has(u.id));

  async function addMember(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedUserId) return;
    setIsPending(true);
    try {
      const res = await fetch(`/api/groups/${group.id}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: selectedUserId }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        alert(
          typeof body?.error === "string" ? body.error : "Failed to add member"
        );
        return;
      }
      setSelectedUserId("");
      router.refresh();
    } catch {
      alert("Network error. Please try again.");
    } finally {
      setIsPending(false);
    }
  }

  async function removeMember(memberId: string, memberName: string) {
    if (!window.confirm(`Remove ${memberName} from "${group.name}"?`)) return;
    setIsPending(true);
    try {
      const res = await fetch(`/api/groups/${group.id}/members/${memberId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        alert(
          typeof body?.error === "string" ? body.error : "Failed to remove member"
        );
        return;
      }
      router.refresh();
    } catch {
      alert("Network error. Please try again.");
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
                  onClick={() => removeMember(m.id, m.name)}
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
          <select
            aria-label={`Add member to ${group.name}`}
            value={selectedUserId}
            onChange={(e) => setSelectedUserId(e.target.value)}
            disabled={isPending || availableUsers.length === 0}
            className="min-w-0 flex-1 rounded-md border bg-background px-1.5 py-1 text-xs outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-50"
          >
            <option value="">
              {availableUsers.length === 0 ? "No users to add" : "Add member…"}
            </option>
            {availableUsers.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={isPending || !selectedUserId}
            className="rounded-md border px-2 py-1 text-xs font-medium transition-colors hover:bg-muted disabled:opacity-50"
          >
            Add
          </button>
        </form>
      )}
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