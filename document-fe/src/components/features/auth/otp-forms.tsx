"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Mail, Smartphone } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { applyApiValidation, toUserMessage } from "@/lib/api/form-errors";
import {
  requestOtpInputSchema,
  verifyOtpInputSchema,
  type OtpChannel,
  type RequestOtpInput,
  type VerifyOtpInput,
} from "@/lib/api/schemas/auth";
import { getPostAuthDestination } from "@/lib/auth/post-auth-destination";
import { useRequestOtp, useVerifyOtp } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";

type Step = "request" | "verify";

type Props = {
  defaultChannel?: OtpChannel;
};

export function OtpFlow({ defaultChannel = "email" }: Props) {
  const [step, setStep] = React.useState<Step>("request");
  const [channel, setChannel] = React.useState<OtpChannel>(defaultChannel);
  const [identifier, setIdentifier] = React.useState<string>("");

  return step === "request" ? (
    <RequestOtpForm
      channel={channel}
      onChannelChange={setChannel}
      onSent={({ identifier: sentTo }) => {
        setIdentifier(sentTo);
        setStep("verify");
      }}
    />
  ) : (
    <VerifyOtpForm
      channel={channel}
      identifier={identifier}
      onBack={() => setStep("request")}
    />
  );
}

function RequestOtpForm({
  channel,
  onChannelChange,
  onSent,
}: {
  channel: OtpChannel;
  onChannelChange: (c: OtpChannel) => void;
  onSent: (input: RequestOtpInput) => void;
}) {
  const requestOtp = useRequestOtp();

  const form = useForm<RequestOtpInput>({
    resolver: zodResolver(requestOtpInputSchema),
    defaultValues: { channel, identifier: "" },
  });

  React.useEffect(() => {
    form.setValue("channel", channel);
  }, [channel, form]);

  async function onSubmit(values: RequestOtpInput) {
    try {
      await requestOtp.mutateAsync(values);
      toast.success(
        values.channel === "sms"
          ? "We've sent a verification code by SMS."
          : "We've emailed you a verification code.",
      );
      onSent(values);
    } catch (error) {
      if (!applyApiValidation(error, form.setError)) {
        toast.error(toUserMessage(error));
      }
    }
  }

  const isSubmitting = requestOtp.isPending || form.formState.isSubmitting;

  return (
    <Form {...form}>
      <form
        noValidate
        method="post"
        onSubmit={form.handleSubmit(onSubmit)}
        className="space-y-5"
        aria-label="Request verification code"
      >
        <div
          className="grid grid-cols-2 gap-2"
          role="radiogroup"
          aria-label="Channel"
        >
          <ChannelChip
            label="Email"
            icon={<Mail className="h-4 w-4" aria-hidden />}
            selected={channel === "email"}
            onClick={() => onChannelChange("email")}
          />
          <ChannelChip
            label="SMS"
            icon={<Smartphone className="h-4 w-4" aria-hidden />}
            selected={channel === "sms"}
            onClick={() => onChannelChange("sms")}
          />
        </div>

        <FormField
          control={form.control}
          name="identifier"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                {channel === "sms" ? "Mobile number" : "Email"}
              </FormLabel>
              <FormControl>
                <Input
                  type={channel === "sms" ? "tel" : "email"}
                  inputMode={channel === "sms" ? "tel" : "email"}
                  autoComplete={channel === "sms" ? "tel" : "email"}
                  placeholder={
                    channel === "sms" ? "+61 400 000 000" : "you@example.com"
                  }
                  disabled={isSubmitting}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
              Sending…
            </>
          ) : (
            "Send verification code"
          )}
        </Button>
      </form>
    </Form>
  );
}

function VerifyOtpForm({
  channel,
  identifier,
  onBack,
}: {
  channel: OtpChannel;
  identifier: string;
  onBack: () => void;
}) {
  const router = useRouter();
  const verifyOtp = useVerifyOtp();

  const form = useForm<VerifyOtpInput>({
    resolver: zodResolver(verifyOtpInputSchema),
    defaultValues: { channel, identifier, code: "" },
  });

  async function onSubmit(values: VerifyOtpInput) {
    try {
      const { user } = await verifyOtp.mutateAsync(values);
      toast.success("Signed in successfully.");
      router.replace(getPostAuthDestination(user));
      router.refresh();
    } catch (error) {
      if (!applyApiValidation(error, form.setError)) {
        toast.error(toUserMessage(error));
      }
    }
  }

  const isSubmitting = verifyOtp.isPending || form.formState.isSubmitting;

  return (
    <Form {...form}>
      <form
        noValidate
        method="post"
        onSubmit={form.handleSubmit(onSubmit)}
        className="space-y-5"
        aria-label="Verify code"
      >
        <p className="text-muted-foreground text-sm">
          We sent a 6-digit code to{" "}
          <span className="text-foreground font-medium">{identifier}</span>. It
          expires in a few minutes.
        </p>

        <FormField
          control={form.control}
          name="code"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Verification code</FormLabel>
              <FormControl>
                <Input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder="123456"
                  disabled={isSubmitting}
                  className="text-center text-2xl tracking-widest"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex flex-col gap-2">
          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
                Verifying…
              </>
            ) : (
              "Verify and sign in"
            )}
          </Button>

          <Button
            type="button"
            variant="ghost"
            className="w-full"
            onClick={onBack}
            disabled={isSubmitting}
          >
            Use a different email or phone
          </Button>
        </div>
      </form>
    </Form>
  );
}

function ChannelChip({
  label,
  icon,
  selected,
  onClick,
}: {
  label: string;
  icon: React.ReactNode;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onClick}
      className={cn(
        "flex items-center justify-center gap-2 rounded-md border px-3 py-2 text-sm transition",
        "focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none",
        selected
          ? "border-primary bg-primary text-primary-foreground"
          : "border-input bg-background hover:bg-accent hover:text-accent-foreground",
      )}
    >
      {icon}
      {label}
    </button>
  );
}
