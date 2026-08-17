"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Loader2, Send } from "lucide-react";
import { toast } from "sonner";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useComments, useCreateComment } from "@/hooks/use-requests";
import { useTeam } from "@/hooks/use-team";
import { ApiError } from "@/lib/api/errors";
import type { Comment, DocumentRequest } from "@/lib/api/schemas/requests";
import type { TeamMember } from "@/lib/api/schemas/team";

type Props = { request: DocumentRequest; canComment: boolean };

type ActivityTab = "all" | "comment" | "portal" | "system";

const EMPTY_COMMENTS: Comment[] = [];

export function RequestCommentsSection({ request, canComment }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [tab, setTab] = React.useState<ActivityTab>("all");
  const focusCommentId = searchParams.get("comment");
  const deepLinkEpoch = focusCommentId ?? "";
  const [dismissedDeepLinkEpoch, setDismissedDeepLinkEpoch] = React.useState("");

  const deepLinkHighlightActive =
    focusCommentId !== null && dismissedDeepLinkEpoch !== deepLinkEpoch;

  const kind = deepLinkHighlightActive
    ? "all"
    : tab === "all"
      ? "all"
      : tab;
  const displayTab: ActivityTab = deepLinkHighlightActive ? "all" : tab;
  const commentsQuery = useComments(request.id, { kind });
  const createComment = useCreateComment(request.id);

  const [body, setBody] = React.useState("");
  const textareaRef = React.useRef<HTMLTextAreaElement | null>(null);
  const [mentionState, setMentionState] = React.useState<{
    open: boolean;
    start: number;
    query: string;
    selectedIndex: number;
  }>({
    open: false,
    start: -1,
    query: "",
    selectedIndex: 0,
  });
  const teamQuery = useTeam({
    q: mentionState.open ? mentionState.query : "",
    page: 1,
    per_page: 8,
  });
  const mentionCandidates = React.useMemo(() => {
    const users = teamQuery.data?.items ?? [];
    if (!mentionState.open) return [] as TeamMember[];
    const q = mentionState.query.trim().toLowerCase();
    if (!q) return users.slice(0, 8);
    return users
      .filter(
        (u) =>
          u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q),
      )
      .slice(0, 8);
  }, [mentionState.open, mentionState.query, teamQuery.data?.items]);

  const submit = async () => {
    const trimmed = body.trim();
    if (!trimmed) return;
    try {
      await createComment.mutateAsync({
        body: trimmed,
        audience: displayTab === "portal" ? "applicant" : "team",
      });
      setBody("");
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : "Could not send comment.",
      );
    }
  };
  const applyMention = React.useCallback(
    (member: TeamMember) => {
      if (!textareaRef.current || mentionState.start < 0) return;
      const el = textareaRef.current;
      const cursor = el.selectionStart ?? body.length;
      const before = body.slice(0, mentionState.start);
      const after = body.slice(cursor);
      const handle = buildMentionHandle(member);
      const next = `${before}@${handle} ${after}`;
      const nextCursor = before.length + handle.length + 2;
      setBody(next);
      setMentionState({ open: false, start: -1, query: "", selectedIndex: 0 });
      window.requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(nextCursor, nextCursor);
      });
    },
    [body, mentionState.start],
  );

  const comments = commentsQuery.data ?? EMPTY_COMMENTS;

  React.useEffect(() => {
    if (!focusCommentId || comments.length === 0) return;
    const el = document.getElementById(`comment-${focusCommentId}`);
    if (!el) return;
    const schedule = window.setTimeout(() => {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 120);
    return () => window.clearTimeout(schedule);
  }, [comments, focusCommentId]);

  const onActivityTabChange = (next: ActivityTab) => {
    setDismissedDeepLinkEpoch(deepLinkEpoch);
    setTab(next);
    if (next === "portal") {
      setMentionState((prev) => (prev.open ? { ...prev, open: false } : prev));
    }
    if (searchParams.get("comment")) {
      const params = new URLSearchParams(searchParams.toString());
      params.delete("comment");
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname);
    }
  };

  return (
    <Card id="request-activity">
      <CardHeader>
        <CardTitle>Activity & comments</CardTitle>
        <CardDescription>
          Notes, @mentions, and system events. Filter the feed below.
        </CardDescription>
        <Tabs
          value={displayTab}
          onValueChange={(v) => onActivityTabChange(v as ActivityTab)}
          className="w-full"
        >
          <TabsList className="grid w-full max-w-2xl grid-cols-2 sm:grid-cols-4">
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="comment">Team</TabsTrigger>
            <TabsTrigger value="portal">Applicant</TabsTrigger>
            <TabsTrigger value="system">System</TabsTrigger>
          </TabsList>
        </Tabs>
      </CardHeader>
      <CardContent className="space-y-4">
        <ol className={displayTab === "portal" ? "space-y-2" : "space-y-4"}>
          {commentsQuery.isLoading ? (
            <li className="text-muted-foreground flex items-center gap-2 text-sm">
              <Loader2 aria-hidden className="size-4 animate-spin" />
              Loading activity…
            </li>
          ) : null}
          {!commentsQuery.isLoading && comments.length === 0 ? (
            <li className="text-muted-foreground text-sm">
              No activity yet.
            </li>
          ) : null}
          {comments.map((comment) =>
            displayTab === "portal" ? (
              <PortalCommentChatRow
                key={comment.id}
                comment={comment}
                highlighted={focusCommentId === comment.id}
              />
            ) : (
              <CommentRow
                key={comment.id}
                comment={comment}
                highlighted={focusCommentId === comment.id}
              />
            ),
          )}
        </ol>

        {canComment ? (
          <div className="border-t pt-4">
            <div className="relative">
              <Textarea
                ref={textareaRef}
                value={body}
                onChange={(event) => {
                  const next = event.target.value;
                  const cursor = event.target.selectionStart ?? next.length;
                  setBody(next);
                  setMentionState((prev) =>
                    detectMentionState(next, cursor, prev.selectedIndex),
                  );
                }}
                onClick={(event) => {
                  const cursor = event.currentTarget.selectionStart ?? body.length;
                  setMentionState((prev) =>
                    detectMentionState(body, cursor, prev.selectedIndex),
                  );
                }}
                onKeyDown={(event) => {
                  if (!mentionState.open || mentionCandidates.length === 0) return;
                  if (event.key === "ArrowDown") {
                    event.preventDefault();
                    setMentionState((prev) => ({
                      ...prev,
                      selectedIndex:
                        (prev.selectedIndex + 1) % mentionCandidates.length,
                    }));
                    return;
                  }
                  if (event.key === "ArrowUp") {
                    event.preventDefault();
                    setMentionState((prev) => ({
                      ...prev,
                      selectedIndex:
                        (prev.selectedIndex - 1 + mentionCandidates.length) %
                        mentionCandidates.length,
                    }));
                    return;
                  }
                  if (event.key === "Enter" || event.key === "Tab") {
                    event.preventDefault();
                    const candidate = mentionCandidates[mentionState.selectedIndex];
                    if (candidate) {
                      applyMention(candidate);
                    }
                    return;
                  }
                  if (event.key === "Escape") {
                    event.preventDefault();
                    setMentionState((prev) => ({ ...prev, open: false }));
                  }
                }}
              placeholder={
                displayTab === "portal"
                  ? "Message applicant… they will get an email and can reply in portal."
                  : "Add a comment or note for your team…"
              }
              rows={3}
              />
              {mentionState.open && displayTab !== "portal" ? (
                <div className="absolute right-0 bottom-full left-0 z-20 mb-1 rounded-md border bg-white p-1 shadow-lg">
                  {teamQuery.isLoading ? (
                    <p className="text-muted-foreground px-2 py-1 text-xs">
                      Loading teammates…
                    </p>
                  ) : mentionCandidates.length === 0 ? (
                    <p className="text-muted-foreground px-2 py-1 text-xs">
                      No teammates found for @{mentionState.query}
                    </p>
                  ) : (
                    mentionCandidates.map((member, idx) => (
                      <button
                        key={member.id}
                        type="button"
                        className={`flex w-full items-center justify-between rounded px-2 py-1 text-left text-sm ${
                          idx === mentionState.selectedIndex
                            ? "bg-slate-100"
                            : "hover:bg-slate-50"
                        }`}
                        onMouseDown={(event) => {
                          event.preventDefault();
                          applyMention(member);
                        }}
                      >
                        <span className="font-medium">{member.name}</span>
                        <span className="text-muted-foreground text-xs">
                          {member.email}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              ) : null}
            </div>
            {displayTab === "portal" ? (
              <p className="text-muted-foreground mt-2 text-xs">
                This sends directly to the applicant portal thread and email.
              </p>
            ) : (
              <p className="text-muted-foreground mt-2 text-xs">
                Tip: use <code>@name</code> or <code>@email</code> to mention a
                teammate.
              </p>
            )}
            <div className="mt-2 flex justify-end">
              <Button
                onClick={submit}
                disabled={!body.trim() || createComment.isPending}
                size="sm"
              >
                {createComment.isPending ? (
                  <Loader2 aria-hidden className="animate-spin" />
                ) : (
                  <Send aria-hidden />
                )}
                Post
              </Button>
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

function CommentRow({
  comment,
  highlighted = false,
}: {
  comment: Comment;
  highlighted?: boolean;
}) {
  const isPortal = comment.kind === "portal";
  const portalDirection = (comment.meta as { portal_direction?: string } | null)
    ?.portal_direction;
  const isPortalFromTeam = isPortal && Boolean(comment.author);
  const name = isPortal
    ? (comment.author?.name ?? "Applicant")
    : (comment.author?.name ?? "System");
  const isSystem = !comment.author && !isPortal;

  return (
    <li
      id={`comment-${comment.id}`}
      className={`flex gap-3 rounded-lg p-1.5 transition-colors ${
        highlighted ? "bg-violet-100/70" : ""
      }`}
    >
      <Avatar className="size-8">
        <AvatarFallback className="text-xs">
          {initials(name)}
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex flex-wrap items-baseline gap-2">
          <span className="text-sm font-medium">{name}</span>
          {isPortal ? (
            <span className="text-muted-foreground text-[10px] uppercase">
              {isPortalFromTeam || portalDirection === "to_applicant"
                ? "to applicant"
                : "from applicant"}
            </span>
          ) : null}
          {isSystem ? (
            <span className="text-muted-foreground text-[10px] uppercase">
              system
            </span>
          ) : null}
          {comment.created_at ? (
            <span className="text-muted-foreground text-xs">
              {formatWhen(comment.created_at)}
            </span>
          ) : null}
        </div>
        <p className="text-sm whitespace-pre-wrap">
          {renderCommentWithMentions(comment.body)}
        </p>
        <MentionedLine meta={comment.meta} />
      </div>
    </li>
  );
}

function PortalCommentChatRow({
  comment,
  highlighted = false,
}: {
  comment: Comment;
  highlighted?: boolean;
}) {
  const portalDirection = (comment.meta as { portal_direction?: string } | null)
    ?.portal_direction;
  const fromTeam = Boolean(comment.author) || portalDirection === "to_applicant";
  const label = fromTeam ? (comment.author?.name ?? "Team") : "Applicant";

  return (
    <li
      id={`comment-${comment.id}`}
      className={`rounded-xl p-1.5 transition-colors ${
        highlighted ? "bg-violet-100/70" : ""
      }`}
    >
      <div className={`flex ${fromTeam ? "justify-end" : "justify-start"}`}>
        <div
          className={
            fromTeam
              ? "max-w-[85%] rounded-2xl rounded-br-md bg-gradient-to-r from-violet-500 to-fuchsia-500 px-3 py-2 text-white shadow-[0_8px_24px_rgba(168,85,247,0.35)]"
              : "max-w-[85%] rounded-2xl rounded-bl-md border border-brand-200/70 bg-gradient-to-r from-brand-50/90 to-violet-50/80 px-3 py-2"
          }
        >
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <p
              className={`text-xs font-semibold ${
                fromTeam ? "text-white/90" : "text-slate-700"
              }`}
            >
              {label}
            </p>
            {comment.created_at ? (
              <span
                className={`text-[11px] ${
                  fromTeam ? "text-white/80" : "text-slate-500"
                }`}
              >
                {formatWhen(comment.created_at)}
              </span>
            ) : null}
          </div>
          <p className="mt-1 whitespace-pre-wrap text-sm">{comment.body}</p>
        </div>
      </div>
    </li>
  );
}

function detectMentionState(
  value: string,
  cursor: number,
  selectedIndex: number,
): { open: boolean; start: number; query: string; selectedIndex: number } {
  const chunk = value.slice(0, cursor);
  const match = chunk.match(/(?:^|\s)@([a-zA-Z0-9._-]*)$/);
  if (!match) {
    return { open: false, start: -1, query: "", selectedIndex: 0 };
  }
  const token = match[1] ?? "";
  return {
    open: true,
    start: cursor - token.length - 1,
    query: token,
    selectedIndex,
  };
}

function buildMentionHandle(member: TeamMember): string {
  const first = member.name
    .trim()
    .split(/\s+/)[0]
    ?.toLowerCase()
    .replace(/[^a-z0-9._-]/g, "");
  if (first && first.length >= 2) return first;
  const emailLocal = member.email.split("@")[0]?.toLowerCase() ?? "";
  return emailLocal.replace(/[^a-z0-9._-]/g, "") || "user";
}

function renderCommentWithMentions(body: string): React.ReactNode {
  const parts = body.split(/(@[a-zA-Z][a-zA-Z0-9._-]*)/g);
  return parts.map((part, idx) => {
    if (/^@[a-zA-Z][a-zA-Z0-9._-]*$/.test(part)) {
      return (
        <span key={`m-${idx}`} className="font-semibold text-slate-900">
          {part}
        </span>
      );
    }
    return <React.Fragment key={`t-${idx}`}>{part}</React.Fragment>;
  });
}

function MentionedLine({ meta }: { meta: Comment["meta"] }) {
  const m = meta as
    | { mentions?: { name: string }[] }
    | null
    | undefined;
  if (!m?.mentions?.length) return null;

  return (
    <p className="text-muted-foreground text-xs">
      Notified:{" "}
      {m.mentions.map((u) => u.name).join(", ")}
    </p>
  );
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function formatWhen(iso: string) {
  try {
    return new Intl.DateTimeFormat(undefined, {
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}
