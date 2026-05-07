"use client";

import * as React from "react";
import {
  Briefcase,
  Check,
  Copy,
  Gift,
  Globe,
  Link2,
  Loader2,
  Mail,
  MessageCircle,
  Send,
  Share2,
} from "lucide-react";
import { toast } from "sonner";

import { SettingsBreadcrumb } from "@/components/features/settings/settings-breadcrumb";
import { useMe, useReferralLedger } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

function formatCents(cents: number) {
  return (cents / 100).toFixed(2);
}

function buildReferralShareText(
  link: string,
  code: string,
  rewardPercent: number
) {
  return `You’re invited to try SmartDocs — sign up with my link below. My referral code is ${code}.\nI earn ${rewardPercent}% in referral credit on your eligible first-year purchases, subject to program terms.\n\n${link}`;
}

function openInNewWindow(url: string) {
  const w = window.open(url, "_blank", "noopener,noreferrer");
  if (!w) {
    toast.error("Pop-up blocked. Allow pop-ups for this site or use Copy link.");
  }
}

export function ReferralSettingsPage() {
  const me = useMe();
  const ledger = useReferralLedger(!!me.data?.referral);
  const [copied, setCopied] = React.useState(false);
  const [clientHasNativeShare, setClientHasNativeShare] = React.useState(false);
  const referral = me.data?.referral;

  React.useEffect(() => {
    if (typeof globalThis.navigator === "undefined") return;
    setClientHasNativeShare("share" in globalThis.navigator);
  }, []);

  const onCopy = async () => {
    if (!referral?.link) return;
    try {
      await navigator.clipboard.writeText(referral.link);
      setCopied(true);
      toast.success("Link copied to clipboard");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy. Select the link and copy it manually.");
    }
  };

  const onCopyFullMessage = async () => {
    if (!referral) return;
    const text = buildReferralShareText(
      referral.link,
      referral.code,
      referral.reward_rate_percent
    );
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Message copied. Paste it into the app you use.");
    } catch {
      toast.error("Could not copy. Try “Copy link” and share manually.");
    }
  };

  const onNativeShare = async () => {
    if (!referral) return;
    const text = buildReferralShareText(
      referral.link,
      referral.code,
      referral.reward_rate_percent
    );
    const payload: ShareData = {
      title: "Join SmartDocs",
      text,
      url: referral.link,
    };
    if (typeof globalThis.navigator === "undefined" || !globalThis.navigator.share) {
      void onCopyFullMessage();
      return;
    }
    if (
      globalThis.navigator.canShare &&
      !globalThis.navigator.canShare(payload)
    ) {
      void onCopyFullMessage();
      return;
    }
    try {
      await globalThis.navigator.share(payload);
    } catch (e) {
      if (e instanceof Error && e.name === "AbortError") return;
      void onCopyFullMessage();
    }
  };

  const onShareWhatsApp = () => {
    if (!referral) return;
    const text = buildReferralShareText(
      referral.link,
      referral.code,
      referral.reward_rate_percent
    );
    openInNewWindow(
      `https://wa.me/?text=${encodeURIComponent(text)}`
    );
  };

  const onShareEmail = () => {
    if (!referral) return;
    const text = buildReferralShareText(
      referral.link,
      referral.code,
      referral.reward_rate_percent
    );
    const subject = encodeURIComponent("You’re invited to try SmartDocs");
    const body = encodeURIComponent(text);
    window.location.href = `mailto:?subject=${subject}&body=${body}`;
  };

  const onShareLinkedIn = () => {
    if (!referral) return;
    const url = encodeURIComponent(referral.link);
    openInNewWindow(
      `https://www.linkedin.com/sharing/share-offsite/?url=${url}`
    );
  };

  const onShareFacebook = () => {
    if (!referral) return;
    openInNewWindow(
      `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(referral.link)}`
    );
  };

  const onShareMessenger = () => {
    if (!referral) return;
    const { link, code } = referral;
    const isMobile = /iPhone|iPad|iPod|Android/i.test(
      globalThis.navigator.userAgent
    );
    if (isMobile) {
      globalThis.window.location.assign(
        `fb-messenger://share?link=${encodeURIComponent(link)}`
      );
      return;
    }
    openInNewWindow(
      `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}`
    );
    toast.message(
      `To send in Messenger, open the app and paste the link, or add code ${code} in a chat. Facebook share opened.`
    );
  };

  if (me.isLoading) {
    return (
      <div className="text-muted-foreground flex items-center gap-2 text-sm">
        <Loader2 className="size-4 animate-spin" aria-hidden />
        Loading…
      </div>
    );
  }

  if (!referral) {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-8">
        <div className="space-y-2">
          <SettingsBreadcrumb
            items={[
              { label: "Settings", href: "/settings" },
              { label: "Referral" },
            ]}
          />
          <h1 className="text-2xl font-semibold tracking-tight">Referral</h1>
        </div>
        <p className="text-muted-foreground text-sm text-pretty">
          Referral rewards are available for organisation accounts. If you
          think this is a mistake, ask your workspace administrator.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-8">
      <div className="space-y-2">
        <SettingsBreadcrumb
          items={[
            { label: "Settings", href: "/settings" },
            { label: "Referral" },
          ]}
        />
        <div className="flex items-center gap-2">
          <div className="bg-muted/80 text-muted-foreground flex size-9 items-center justify-center rounded-lg">
            <Gift className="size-4" aria-hidden />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">Referral</h1>
        </div>
        <p className="text-muted-foreground text-sm text-pretty">
          {referral.summary}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Your link</CardTitle>
          <CardDescription>
            Share this link. When someone joins and pays, you earn{" "}
            {referral.reward_rate_percent}% of eligible purchase amounts
            (excluding tax) for their first 12 months as a paying customer.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
            Code
          </div>
          <p className="font-mono text-sm font-medium">{referral.code}</p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
            <Input
              readOnly
              value={referral.link}
              className="min-w-0 grow font-mono text-xs"
            />
            <div className="flex shrink-0 gap-2 self-stretch sm:self-auto">
              <Button
                type="button"
                variant="secondary"
                className="shrink-0"
                onClick={onCopy}
              >
                {copied ? (
                  <>
                    <Check className="size-4" aria-hidden />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="size-4" aria-hidden />
                    Copy
                  </>
                )}
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button type="button" className="shrink-0 gap-2" variant="default">
                    <Share2 className="size-4" aria-hidden />
                    Share
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  {clientHasNativeShare && (
                    <>
                      <DropdownMenuItem onSelect={() => void onNativeShare()}>
                        <Share2
                          className="text-muted-foreground"
                          aria-hidden
                        />
                        Share with…
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                    </>
                  )}
                  <DropdownMenuItem
                    onSelect={onShareWhatsApp}
                    className="gap-2 pl-1.5"
                  >
                    <Send className="text-muted-foreground" aria-hidden />
                    WhatsApp
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={onShareMessenger}
                    className="gap-2 pl-1.5"
                  >
                    <MessageCircle
                      className="text-muted-foreground"
                      aria-hidden
                    />
                    Messenger
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={onShareEmail}
                    className="gap-2 pl-1.5"
                  >
                    <Mail className="text-muted-foreground" aria-hidden />
                    Email
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={onShareLinkedIn}
                    className="gap-2 pl-1.5"
                  >
                    <Briefcase className="text-muted-foreground" aria-hidden />
                    LinkedIn
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={onShareFacebook}
                    className="gap-2 pl-1.5"
                  >
                    <Globe className="text-muted-foreground" aria-hidden />
                    Facebook
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onSelect={() => void onCopyFullMessage()}
                    className="gap-2 pl-1.5"
                  >
                    <Link2 className="text-muted-foreground" aria-hidden />
                    Copy full message
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={onCopy} className="gap-2 pl-1.5">
                    <Copy className="text-muted-foreground" aria-hidden />
                    Copy link
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Credit balance</CardTitle>
          <CardDescription>
            Credited to your account for use against subscription charges (when
            enabled by your plan).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-2xl font-semibold tabular-nums">
            {formatCents(referral.credit_balance_cents)}
          </p>
          <p className="text-muted-foreground mt-1 text-xs">Amounts in your organisation currency</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>History</CardTitle>
          <CardDescription>Recent referral credits (last 50).</CardDescription>
        </CardHeader>
        <CardContent>
          {ledger.isLoading ? (
            <p className="text-muted-foreground flex items-center gap-2 text-sm">
              <Loader2 className="size-4 animate-spin" aria-hidden />
              Loading history…
            </p>
          ) : !ledger.data?.items.length ? (
            <p className="text-muted-foreground text-sm">No credit activity yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right">Purchase</TableHead>
                  <TableHead className="text-right">Your credit (25%)</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {ledger.data.items.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="text-muted-foreground text-sm">
                      {row.created_at
                        ? new Date(row.created_at).toLocaleString(undefined, {
                            dateStyle: "short",
                            timeStyle: "short",
                          })
                        : "—"}
                    </TableCell>
                    <TableCell className="text-right text-sm tabular-nums">
                      {formatCents(row.base_amount_cents)}
                    </TableCell>
                    <TableCell className="text-right text-sm font-medium tabular-nums">
                      {formatCents(row.credit_amount_cents)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
