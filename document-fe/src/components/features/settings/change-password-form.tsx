"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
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
import { useChangePassword } from "@/hooks/use-auth";
import { applyApiValidation, toUserMessage } from "@/lib/api/form-errors";
import { ApiError } from "@/lib/api/errors";
import {
  changePasswordInputSchema,
  type AuthUser,
  type ChangePasswordInput,
} from "@/lib/api/schemas/auth";

type Props = { user: AuthUser };

/**
 * Self-service password rotation for staff who use email + password.
 * The API enforces a password hash; OTP-only accounts get 403.
 */
export function ChangePasswordForm({ user }: Props) {
  const change = useChangePassword();
  const isInternal = user.user_type === "internal";

  const form = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordInputSchema),
    defaultValues: {
      current_password: "",
      password: "",
      password_confirmation: "",
    },
  });

  if (!isInternal) {
    return (
      <p className="text-muted-foreground text-sm">
        Password changes apply to work accounts that sign in with email and
        password.
      </p>
    );
  }

  async function onSubmit(values: ChangePasswordInput) {
    try {
      await change.mutateAsync(values);
      toast.success("Password updated.");
      form.reset({
        current_password: "",
        password: "",
        password_confirmation: "",
      });
    } catch (error) {
      if (error instanceof ApiError && error.isForbidden) {
        toast.error("Password change is not available for this account.");
        return;
      }
      if (!applyApiValidation(error, form.setError)) {
        toast.error(toUserMessage(error));
      }
    }
  }

  const isSubmitting = change.isPending || form.formState.isSubmitting;

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="space-y-4"
        aria-label="Change password"
      >
        <FormField
          control={form.control}
          name="current_password"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Current password</FormLabel>
              <FormControl>
                <Input
                  type="password"
                  autoComplete="current-password"
                  disabled={isSubmitting}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="password"
          render={({ field }) => (
            <FormItem>
              <FormLabel>New password</FormLabel>
              <FormControl>
                <Input
                  type="password"
                  autoComplete="new-password"
                  disabled={isSubmitting}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="password_confirmation"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Confirm new password</FormLabel>
              <FormControl>
                <Input
                  type="password"
                  autoComplete="new-password"
                  disabled={isSubmitting}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
              Updating…
            </>
          ) : (
            "Update password"
          )}
        </Button>
      </form>
    </Form>
  );
}
