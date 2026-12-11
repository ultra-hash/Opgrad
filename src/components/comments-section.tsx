"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatDate } from "@/lib/utils";

// ─── Types ───────────────────────────────────────────────────────────────────

export interface CommentNode {
  id: string;
  body: string;
  createdAt: string; // ISO string (serializable from server)
  user: { name: string };
  replies: CommentNode[];
}

interface CommentsSectionProps {
  issueId: string;
  /** The signed-in user (from the session cookie), or null when anonymous */
  currentUser: { id: string; name: string } | null;
  /** Top-level comments with nested replies, in chronological order */
  comments: CommentNode[];
}

const textareaClasses =
  "w-full resize-none rounded-md border bg-background px-3 py-2 text-sm outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-primary";

function formatError(body: { error?: unknown } | null): string {
  return Array.isArray(body?.error)
    ? body.error.map((e: { message: string }) => e.message).join(", ")
    : (body as { error?: string } | null)?.error || "Something went wrong";
}

// ─── Single comment (recursive) ──────────────────────────────────────────────

function CommentItem({
  comment,
  issueId,
  canModerate,
  depth,
  onPosted,
}: {
  comment: CommentNode;
  issueId: string;
  canModerate: boolean;
  depth: number;
  onPosted: () => void;
}) {
  const [isReplying, setIsReplying] = useState(false);
  const [replyBody, setReplyBody] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submitReply(e: React.FormEvent) {
    e.preventDefault();
    if (!replyBody.trim()) return;
    setIsSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          issueId,
          body: replyBody.trim(),
          parentCommentId: comment.id,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        setError(res.status === 401 ? "Please sign in to reply." : formatError(body));
        return;
      }
      setReplyBody("");
      setIsReplying(false);
      onPosted();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function deleteComment() {
    if (!window.confirm("Delete this comment? Its replies will be deleted too.")) {
      return;
    }
    const res = await fetch(`/api/comments/${comment.id}`, { method: "DELETE" });
    if (!res.ok) {
      alert(res.status === 401 ? "Please sign in to delete comments." : "Failed to delete comment");
      return;
    }
    onPosted();
  }

  return (
    <li className={depth > 0 ? "mt-3" : ""}>
      <div className="flex gap-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-medium text-primary">
          {comment.user.name[0]}
        </span>
        <div className="min-w-0 flex-1">
          <div className="rounded-xl border bg-card p-3">
            <div className="mb-1 flex items-center gap-2 text-xs">
              <span className="font-medium">{comment.user.name}</span>
              <span className="text-muted-foreground">
                {formatDate(comment.createdAt)}
              </span>
            </div>
            <p className="whitespace-pre-wrap text-sm">{comment.body}</p>
          </div>

          {/* Actions */}
          {canModerate && (
            <div className="mt-1 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsReplying((v) => !v)}
                className="text-xs font-medium text-muted-foreground transition-colors hover:text-primary"
              >
                {isReplying ? "Cancel" : "Reply"}
              </button>
              <button
                type="button"
                onClick={deleteComment}
                className="text-xs text-muted-foreground transition-colors hover:text-red-600"
              >
                Delete
              </button>
            </div>
          )}

          {/* Reply form */}
          {isReplying && (
            <form onSubmit={submitReply} className="mt-2 space-y-2">
              <textarea
                value={replyBody}
                onChange={(e) => setReplyBody(e.target.value)}
                rows={2}
                placeholder={`Reply to ${comment.user.name}…`}
                aria-label="Reply body"
                className={textareaClasses}
              />
              {error && (
                <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
              )}
              <div className="flex items-center justify-end">
                <button
                  type="submit"
                  disabled={isSubmitting || !replyBody.trim()}
                  className="rounded-full bg-primary px-3.5 py-1.5 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
                >
                  {isSubmitting ? "Replying…" : "Reply"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* Nested replies */}
      {comment.replies.length > 0 && (
        <ul className="mt-1 ml-11 border-l pl-4">
          {comment.replies.map((reply) => (
            <CommentItem
              key={reply.id}
              comment={reply}
              issueId={issueId}
              canModerate={canModerate}
              depth={depth + 1}
              onPosted={onPosted}
            />
          ))}
        </ul>
      )}
    </li>
  );
}

// ─── Section ─────────────────────────────────────────────────────────────────

export function CommentsSection({
  issueId,
  currentUser,
  comments,
}: CommentsSectionProps) {
  const router = useRouter();

  // Total count including nested replies
  function countAll(nodes: CommentNode[]): number {
    return nodes.reduce((sum, n) => sum + 1 + countAll(n.replies), 0);
  }

  const [body, setBody] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function refresh() {
    router.refresh();
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    setIsSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ issueId, body: body.trim() }),
      });
      if (!res.ok) {
        const resBody = await res.json().catch(() => null);
        setError(res.status === 401 ? "Please sign in to comment." : formatError(resBody));
        return;
      }
      setBody("");
      refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="mt-6">
      <h2 className="mb-2 text-sm font-semibold text-muted-foreground">
        Comments ({countAll(comments)})
      </h2>

      {comments.length === 0 ? (
        <p className="mb-4 text-sm text-muted-foreground">No comments yet.</p>
      ) : (
        <ul className="mb-6 space-y-4">
          {comments.map((comment) => (
            <CommentItem
              key={comment.id}
              comment={comment}
              issueId={issueId}
              canModerate={!!currentUser}
              depth={0}
              onPosted={refresh}
            />
          ))}
        </ul>
      )}

      {/* New comment */}
      {currentUser ? (
        <form onSubmit={onSubmit} className="space-y-2">
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={3}
            placeholder={`Comment as ${currentUser.name}…`}
            aria-label="Comment body"
            className={textareaClasses}
          />
          {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
          <div className="flex items-center justify-end">
            <button
              type="submit"
              disabled={isSubmitting || !body.trim()}
              className="rounded-full bg-primary px-3.5 py-1.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
            >
              {isSubmitting ? "Posting…" : "Comment"}
            </button>
          </div>
        </form>
      ) : (
        <p className="text-sm text-muted-foreground">
          <Link href="/login" className="font-medium text-primary hover:underline">
            Sign in
          </Link>{" "}
          to join the conversation.
        </p>
      )}
    </section>
  );
}