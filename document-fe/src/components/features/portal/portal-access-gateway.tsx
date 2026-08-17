"use client";

import * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, Shield } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { portalKeys } from "@/hooks/use-portal-request";
import { portalHeaders } from "@/hooks/use-portal-token";
import { ApiError } from "@/lib/api/errors";
import { http } from "@/lib/api/http";
import {
  portalConsentResultSchema,
  portalOtpSentResultSchema,
  portalOtpVerifyResultSchema,
  type PortalRequest,
} from "@/lib/api/schemas/portal";

type Props = {
  requestUuid: string;
  token: string;
  request: PortalRequest;
};

type Channel = "email" | "sms";

/**
 * Pre-upload gateway: identity (OTP) and mandatory legal consent.
 * Upload routes remain blocked on the server until the portal is unlocked.
 */
export function PortalAccessGateway({ requestUuid, token, request }: Props) {
  const queryClient = useQueryClient();
  const { portal } = request;
  const next = portal.next_step;

  const onAccessComplete = React.useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: portalKeys.detail(requestUuid) });
  }, [queryClient, requestUuid]);

  if (!portal.can_use_email && !portal.can_use_sms) {
    return (
      <Alert variant="destructive">
        <AlertTitle>No contact method available</AlertTitle>
        <AlertDescription>
          No contact method available. Please contact support.
        </AlertDescription>
      </Alert>
    );
  }

  if (next === "otp") {
    return (
      <OtpPanel
        requestUuid={requestUuid}
        token={token}
        portal={portal}
        onVerified={onAccessComplete}
      />
    );
  }

  if (next === "consent") {
    return (
      <ConsentPanel
        requestUuid={requestUuid}
        token={token}
        portal={portal}
        onRecorded={onAccessComplete}
      />
    );
  }

  return (
    <Alert>
      <AlertTitle>Almost there</AlertTitle>
      <AlertDescription>
        Refresh the page, or return to the link from your email. If the problem
        continues, contact your broker.
      </AlertDescription>
    </Alert>
  );
}

function VerificationMethodSelector({
  channel,
  canEmail,
  canSms,
  onChange,
  disabled,
}: {
  channel: Channel;
  canEmail: boolean;
  canSms: boolean;
  onChange: (c: Channel) => void;
  disabled?: boolean;
}) {
  return (
    <div className="space-y-2">
      <Label className="text-foreground">Verification method</Label>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant={channel === "email" ? "default" : "outline"}
          disabled={disabled || !canEmail}
          onClick={() => onChange("email")}
        >
          Verify via Email
        </Button>
        <Button
          type="button"
          size="sm"
          variant={channel === "sms" ? "default" : "outline"}
          disabled={disabled || !canSms}
          onClick={() => onChange("sms")}
        >
          Verify via SMS
        </Button>
      </div>
    </div>
  );
}

function MaskedContactDisplay({
  channel,
  maskedEmail,
  maskedPhone,
}: {
  channel: Channel;
  maskedEmail: string | null | undefined;
  maskedPhone: string | null | undefined;
}) {
  const mask = channel === "email" ? maskedEmail : maskedPhone;
  if (!mask) return null;
  return (
    <p className="text-muted-foreground text-sm">
      <span className="text-foreground font-medium">
        {channel === "email" ? "On file (email)" : "On file (mobile)"}
      </span>
      {": "}
      {mask}
    </p>
  );
}

function OtpPanel({
  requestUuid,
  token,
  portal,
  onVerified,
}: {
  requestUuid: string;
  token: string;
  portal: PortalRequest["portal"];
  onVerified: () => void;
}) {
  const [channel, setChannel] = React.useState<Channel>(
    portal.can_use_email ? "email" : "sms",
  );
  const [code, setCode] = React.useState("");
  const [sentMeta, setSentMeta] = React.useState<{
    expiresInSeconds: number;
  } | null>(null);

  React.useEffect(() => {
    if (channel === "email" && !portal.can_use_email && portal.can_use_sms) {
      setChannel("sms");
    } else if (channel === "sms" && !portal.can_use_sms && portal.can_use_email) {
      setChannel("email");
    }
  }, [channel, portal.can_use_email, portal.can_use_sms]);

  const startMutation = useMutation({
    mutationFn: async () => {
      const raw = await http<unknown>(
        `/api/portal/requests/${requestUuid}/access/otp`,
        {
          method: "POST",
          headers: portalHeaders(token),
          body: { channel },
        },
      );
      return portalOtpSentResultSchema.parse(raw);
    },
    onSuccess: (data) => {
      setSentMeta({ expiresInSeconds: data.expires_in_seconds });
      setCode("");
    },
  });

  const verifyMutation = useMutation({
    mutationFn: async () => {
      const raw = await http<unknown>(
        `/api/portal/requests/${requestUuid}/access/otp/verify`,
        {
          method: "POST",
          headers: portalHeaders(token),
          body: { code: code.trim() },
        },
      );
      return portalOtpVerifyResultSchema.parse(raw);
    },
    onSuccess: () => {
      onVerified();
    },
  });

  const err =
    (startMutation.error as Error | null) ??
    (verifyMutation.error as Error | null);
  const message =
    err instanceof ApiError ? err.message : err?.message ?? null;

  const bothChannels = portal.can_use_email && portal.can_use_sms;
  const maskHint =
    channel === "email" ? portal.masked_email : portal.masked_phone;

  const setChannelAndResetSent = (c: Channel) => {
    setChannel(c);
    setSentMeta(null);
    setCode("");
  };

  const sendLabel =
    channel === "email" ? "Send code to email" : "Send code to phone";

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start gap-3">
          <div className="bg-primary/10 flex size-10 shrink-0 items-center justify-center rounded-full">
            <Shield aria-hidden className="text-primary size-5" />
          </div>
          <div className="space-y-1">
            <CardTitle className="text-lg">Verify your identity</CardTitle>
            <CardDescription>
              {sentMeta ? (
                <>
                  We&apos;ve sent a verification code to your selected contact method. Enter it below
                  to continue.
                </>
              ) : (
                <>
                  We&apos;ll send a one-time code using the contact details your broker has on file.
                  You don&apos;t need to type your email or phone.
                </>
              )}
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {message ? (
          <Alert variant="destructive">
            <AlertDescription>{message}</AlertDescription>
          </Alert>
        ) : null}

        {!sentMeta ? (
          <>
            {bothChannels ? (
              <VerificationMethodSelector
                channel={channel}
                canEmail={portal.can_use_email}
                canSms={portal.can_use_sms}
                onChange={setChannelAndResetSent}
                disabled={startMutation.isPending}
              />
            ) : null}
            <MaskedContactDisplay
              channel={channel}
              maskedEmail={portal.masked_email}
              maskedPhone={portal.masked_phone}
            />
            <Button
              type="button"
              className="w-full sm:w-auto"
              disabled={startMutation.isPending}
              onClick={() => startMutation.mutate()}
            >
              {startMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Sending code…
                </>
              ) : (
                sendLabel
              )}
            </Button>
          </>
        ) : (
          <div className="space-y-4 border-t pt-4">
            <p className="text-sm leading-relaxed">
              Enter the verification code sent to your{" "}
              {channel === "email" ? "email" : "mobile"}:{" "}
              <span className="font-medium text-foreground">{maskHint ?? "—"}</span>
            </p>
            <p className="text-muted-foreground text-xs">
              Code expires in {Math.floor(sentMeta.expiresInSeconds / 60)} minutes.
            </p>
            <div className="space-y-2">
              <Label htmlFor="portal-otp-code">One-time code</Label>
              <Input
                id="portal-otp-code"
                name="otp"
                inputMode="numeric"
                autoComplete="one-time-code"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                disabled={verifyMutation.isPending}
                maxLength={12}
                placeholder="123456"
              />
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <Button
                type="button"
                className="w-full sm:w-auto"
                disabled={verifyMutation.isPending || code.trim().length < 4}
                onClick={() => verifyMutation.mutate()}
              >
                {verifyMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" />
                    Verifying…
                  </>
                ) : (
                  "Verify and continue"
                )}
              </Button>
              <Button
                type="button"
                variant="link"
                className="h-auto px-0 text-muted-foreground"
                disabled={startMutation.isPending || verifyMutation.isPending}
                onClick={() => startMutation.mutate()}
              >
                {startMutation.isPending ? (
                  <span className="inline-flex items-center gap-2">
                    <Loader2 className="size-4 animate-spin" />
                    Resending…
                  </span>
                ) : (
                  "Didn’t receive it? Resend code"
                )}
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function ConsentPanel({
  requestUuid,
  token,
  portal,
  onRecorded,
}: {
  requestUuid: string;
  token: string;
  portal: PortalRequest["portal"];
  onRecorded: () => void;
}) {
  const [consent, setConsent] = React.useState(false);

  const consentMutation = useMutation({
    mutationFn: async () => {
      const raw = await http<unknown>(
        `/api/portal/requests/${requestUuid}/access/consent`,
        {
          method: "POST",
          headers: portalHeaders(token),
          body: { terms_accepted: true, privacy_accepted: true },
        },
      );
      return portalConsentResultSchema.parse(raw);
    },
    onSuccess: () => onRecorded(),
  });

  const err = consentMutation.error as Error | null;
  const message = err instanceof ApiError ? err.message : err?.message;

  const canSubmit = consent && !consentMutation.isPending;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Terms and privacy</CardTitle>
        <CardDescription>
          Before you upload documents, confirm you have read and agree to the
          following.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {message ? (
          <Alert variant="destructive">
            <AlertDescription>{message}</AlertDescription>
          </Alert>
        ) : null}

        <div className="flex items-start gap-3">
          <Checkbox
            id="portal-consent-both"
            checked={consent}
            onCheckedChange={(v) => setConsent(v === true)}
          />
          <label
            htmlFor="portal-consent-both"
            className="text-sm leading-relaxed peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
          >
            I accept the{" "}
            <a
              href={portal.terms_url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary font-medium underline"
            >
              Terms &amp; Conditions
            </a>{" "}
            and I acknowledge the{" "}
            <a
              href={portal.privacy_url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary font-medium underline"
            >
              Privacy Policy
            </a>
            .
          </label>
        </div>

        <Button
          type="button"
          className="w-full sm:w-auto"
          disabled={!canSubmit}
          onClick={() => consentMutation.mutate()}
        >
          {consentMutation.isPending ? (
            <>
              <Loader2 className="mr-2 size-4 animate-spin" />
              Saving…
            </>
          ) : (
            "Continue to documents"
          )}
        </Button>
      </CardContent>
    </Card>
  );
}
