"use client";

import * as React from "react";
import { Loader2, MessageCircleHeart, Send } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { portalHeaders } from "@/hooks/use-portal-token";
import { ApiError } from "@/lib/api/errors";
import { http } from "@/lib/api/http";
import type { Comment } from "@/lib/api/schemas/requests";

type Props = {
  requestUuid: string;
  token: string;
  comments: Comment[];
};

/**
 * General message to the broker team, shown at the foot of the portal
 * checklist. Stored as a `portal` comment in the same activity stream
 * brokers see in the back-office request view.
 */
export function PortalApplicantMessage({ requestUuid, token, comments }: Props) {
  const [body, setBody] = React.useState("");
  const [pending, setPending] = React.useState(false);

  const send = async () => {
    const trimmed = body.trim();
    if (!trimmed) return;
    setPending(true);
    try {
      await http<Comment>(`/api/portal/requests/${requestUuid}/comments`, {
        method: "POST",
        headers: portalHeaders(token),
        body: { body: trimmed },
      });
      setBody("");
      toast.success("We shared your message with your broker.");
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Could not send your message. Please try again.",
      );
    } finally {
      setPending(false);
    }
  };

  return (
    <Card className="border-brand-200/60 from-fuchsia-50/45 via-violet-50/40 to-sky-50/45 bg-gradient-to-r shadow-[0_16px_38px_rgba(139,92,246,0.16)]">
      <CardHeader className="gap-1.5">
        <CardTitle className="text-base">
          <span className="inline-flex items-center gap-2">
            <span className="rounded-full border border-fuchsia-200 bg-fuchsia-100/70 p-1">
              <MessageCircleHeart className="size-3.5 text-fuchsia-700" aria-hidden />
            </span>
            Message your broker
          </span>
        </CardTitle>
        <CardDescription>
          Questions, timing updates, or anything else you want the team to
          know. This appears in their activity feed for this request.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {comments.length > 0 ? (
          <div className="max-h-72 space-y-2 overflow-y-auto rounded-xl border border-fuchsia-100/80 bg-white/75 p-3">
            {comments.map((comment) => {
              const fromTeam = Boolean(comment.author);
              return (
                <div
                  key={comment.id}
                  className={`flex ${fromTeam ? "justify-start" : "justify-end"}`}
                >
                  <div
                    className={
                      fromTeam
                        ? "max-w-[80%] rounded-2xl rounded-bl-md border border-brand-200/70 bg-gradient-to-r from-brand-50/90 to-violet-50/80 px-3 py-2"
                        : "max-w-[80%] rounded-2xl rounded-br-md bg-gradient-to-r from-violet-500 to-fuchsia-500 px-3 py-2 text-white shadow-[0_8px_24px_rgba(168,85,247,0.35)]"
                    }
                  >
                    <p
                      className={`text-xs font-semibold ${fromTeam ? "text-slate-700" : "text-white/90"}`}
                    >
                      {fromTeam ? comment.author?.name ?? "Team" : "You"}
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-sm">{comment.body}</p>
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}
        <Textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={4}
          placeholder="e.g. I can send last month’s payslip on Friday when I return from travel."
          disabled={pending}
          className="border-fuchsia-200/70 bg-white/90 shadow-inner focus-visible:ring-fuchsia-300"
        />
        <div className="flex justify-end">
          <Button
            type="button"
            onClick={() => void send()}
            disabled={!body.trim() || pending}
            className="min-w-[132px]"
          >
            {pending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden />
            ) : (
              <Send className="size-4" aria-hidden />
            )}
            Send message
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
