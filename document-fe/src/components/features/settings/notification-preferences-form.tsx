"use client";

import * as React from "react";
import Link from "next/link";
import { HelpCircle, Loader2, Save } from "lucide-react";
import { toast } from "sonner";

import {
  useMarkMentionNotificationRead,
  useMentionNotifications,
  useUpdateProfile,
} from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { AuthUser } from "@/lib/api/schemas/auth";
import { toUserMessage } from "@/lib/api/form-errors";

const STORAGE_KEY = "smartdocs.notification-prefs.v1";

export type NotificationPrefs = {
  /** In-app / email to sign-in address */
  accountEmail: boolean;
  /** If profile has a separate contact email — placeholder until synced */
  contactEmail: boolean;
  /** New documents submitted, rejections, broker comments */
  requestActivity: boolean;
  /** Portal reminders and escalations (as applicable) */
  clientProgress: boolean;
};

const DEFAULTS: NotificationPrefs = {
  accountEmail: true,
  contactEmail: true,
  requestActivity: true,
  clientProgress: true,
};

function readStored(): NotificationPrefs {
  if (typeof window === "undefined") return DEFAULTS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULTS;
    const parsed = JSON.parse(raw) as Partial<NotificationPrefs>;
    return { ...DEFAULTS, ...parsed };
  } catch {
    return DEFAULTS;
  }
}

type Props = { user: AuthUser };

/**
 * Per-browser notification toggles. Enterprise deployments can map this
 * to an API when notification endpoints exist.
 */
export function NotificationPreferencesForm({ user }: Props) {
  const [prefs, setPrefs] = React.useState<NotificationPrefs>(DEFAULTS);
  const [ready, setReady] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const updateMe = useUpdateProfile();
  const mentions = useMentionNotifications({ unreadOnly: false });
  const markMentionRead = useMarkMentionNotificationRead();

  React.useEffect(() => {
    const stored = readStored();
    const has = Boolean(user.contact_email?.trim());
    setPrefs({
      ...stored,
      contactEmail: has && (user.notify_copy_to_contact !== false),
    });
    setReady(true);
  }, [user.id, user.contact_email, user.notify_copy_to_contact]);

  const hasContact = Boolean(
    user.contact_email && user.contact_email.trim() !== "",
  );

  const contactHint = !hasContact
    ? "No contact email on file. Add one under Profile. Mail is still sent from the system (e.g. noreply); your contact is an extra copy (BCC)."
    : "Mail is sent from the system (e.g. noreply). A second copy can go to your contact: " + user.contact_email!;

  async function save() {
    setSaving(true);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
      await updateMe.mutateAsync({
        name: user.name,
        phone: user.phone ?? "",
        contact_email: (user.contact_email ?? "").trim(),
        notify_copy_to_contact: prefs.contactEmail,
      });
      toast.success("Notification preferences saved");
    } catch (e) {
      toast.error(toUserMessage(e));
    } finally {
      setSaving(false);
    }
  }

  if (!ready) {
    return (
      <p className="text-muted-foreground flex items-center gap-2 text-sm">
        <Loader2 className="size-4 animate-spin" />
        Loading preferences…
      </p>
    );
  }

  return (
    <div className="space-y-6">
      <p className="text-muted-foreground text-sm">
        Control where SmartDocs may reach you. Your sign-in address is always{" "}
        <span className="text-foreground font-medium">{user.email}</span>.{" "}
        These preferences apply in this browser until account-wide sync is
        enabled.
      </p>

      <Card>
        <CardHeader className="space-y-1">
          <div className="flex items-center gap-2">
            <CardTitle className="text-base">Request & document activity</CardTitle>
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    className="text-muted-foreground hover:text-foreground inline-flex"
                    aria-label="About this section"
                  >
                    <HelpCircle className="size-4" />
                  </button>
                </TooltipTrigger>
                <TooltipContent className="max-w-xs text-sm">
                  When clients upload files, a document is rejected, or your
                  team comments on a request, you can choose which addresses
                  receive a message.
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-start gap-3 rounded-md border p-3">
            <Checkbox
              id="acct"
              checked={prefs.accountEmail}
              onCheckedChange={(v) =>
                setPrefs((p) => ({ ...p, accountEmail: v === true }))
              }
            />
            <div className="min-w-0 space-y-0.5">
              <Label htmlFor="acct" className="text-sm font-medium">
                Account email
              </Label>
              <p className="text-muted-foreground text-sm">{user.email}</p>
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-md border p-3">
            <Checkbox
              id="req"
              checked={prefs.requestActivity}
              onCheckedChange={(v) =>
                setPrefs((p) => ({ ...p, requestActivity: v === true }))
              }
            />
            <div className="min-w-0">
              <Label htmlFor="req" className="text-sm font-medium">
                Product updates for my requests
              </Label>
              <p className="text-muted-foreground text-sm">
                Submissions, status changes, and team notes on my requests.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Client & portal</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-start gap-3 rounded-md border p-3">
            <Checkbox
              id="contact"
              checked={prefs.contactEmail}
              disabled={!hasContact}
              onCheckedChange={(v) =>
                setPrefs((p) => ({ ...p, contactEmail: v === true }))
              }
            />
            <div className="min-w-0">
              <Label htmlFor="contact" className="text-sm font-medium">
                Also send a copy to my contact email
              </Label>
              <p className="text-muted-foreground text-sm">{contactHint}</p>
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-md border p-3">
            <Checkbox
              id="client"
              checked={prefs.clientProgress}
              onCheckedChange={(v) =>
                setPrefs((p) => ({ ...p, clientProgress: v === true }))
              }
            />
            <div className="min-w-0">
              <Label htmlFor="client" className="text-sm font-medium">
                Client progress updates
              </Label>
              <p className="text-muted-foreground text-sm">
                Reminders, portal access milestones, and escalations for
                document requests I own or work on.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button
          type="button"
          onClick={() => void save()}
          disabled={saving || updateMe.isPending}
        >
          {saving || updateMe.isPending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden />
          ) : (
            <Save className="size-4" aria-hidden />
          )}
          Save preferences
        </Button>
      </div>

      <Card>
        <CardHeader className="space-y-1">
          <CardTitle className="text-base">Mentions & activity alerts</CardTitle>
          <p className="text-muted-foreground text-sm">
            When someone mentions you in a client request comment, it appears
            here and is also sent by email.
          </p>
        </CardHeader>
        <CardContent className="space-y-3">
          {mentions.isLoading ? (
            <p className="text-muted-foreground flex items-center gap-2 text-sm">
              <Loader2 className="size-4 animate-spin" />
              Loading mention alerts...
            </p>
          ) : null}
          {mentions.isError ? (
            <p className="text-sm text-destructive">
              Could not load mention alerts right now.
            </p>
          ) : null}
          {!mentions.isLoading &&
          !mentions.isError &&
          (mentions.data?.items.length ?? 0) === 0 ? (
            <p className="text-muted-foreground text-sm">
              No mention notifications yet.
            </p>
          ) : null}

          {(mentions.data?.items ?? []).map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3"
            >
              <div className="min-w-0 space-y-0.5">
                <p className="text-sm font-medium">{item.title}</p>
                <p className="text-muted-foreground text-xs">{item.message}</p>
                <p className="text-muted-foreground text-[11px]">
                  {item.created_at ? formatWhen(item.created_at) : ""}
                  {item.read_at ? " · read" : " · unread"}
                </p>
              </div>
              {item.action_url ? (
                <Button asChild size="sm" variant="outline">
                  <Link
                    href={item.action_url}
                    onClick={() => {
                      if (!item.read_at) {
                        markMentionRead.mutate(item.id);
                      }
                    }}
                  >
                    Open comment
                  </Link>
                </Button>
              ) : null}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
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
