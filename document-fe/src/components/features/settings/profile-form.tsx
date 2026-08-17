"use client";

import * as React from "react";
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
import { useUpdateProfile } from "@/hooks/use-auth";
import { applyApiValidation, toUserMessage } from "@/lib/api/form-errors";
import {
  type AuthUser,
  type UpdateMeInput,
  updateMeInputSchema,
} from "@/lib/api/schemas/auth";

type Props = { user: AuthUser };

export function ProfileForm({ user }: Props) {
  const update = useUpdateProfile();

  const form = useForm<UpdateMeInput>({
    resolver: zodResolver(updateMeInputSchema),
    defaultValues: {
      name: user.name,
      phone: user.phone ?? "",
      contact_email: user.contact_email ?? "",
      notify_copy_to_contact: user.notify_copy_to_contact !== false,
    },
  });

  React.useEffect(() => {
    form.reset({
      name: user.name,
      phone: user.phone ?? "",
      contact_email: user.contact_email ?? "",
      notify_copy_to_contact: user.notify_copy_to_contact !== false,
    });
  }, [form, user.name, user.phone, user.contact_email, user.notify_copy_to_contact]);

  async function onSubmit(values: UpdateMeInput) {
    try {
      await update.mutateAsync({
        ...values,
        contact_email: values.contact_email.trim(),
      });
      toast.success("Profile updated.");
    } catch (error) {
      if (!applyApiValidation(error, form.setError)) {
        toast.error(toUserMessage(error));
      }
    }
  }

  const isSubmitting = update.isPending || form.formState.isSubmitting;

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="space-y-4"
        aria-label="Profile details"
      >
        <p className="text-muted-foreground text-sm">
          Your sign-in address and organisation are managed by an administrator.
          Product emails are sent from the system (for example, noreply) as the
          sender. You can add a separate work contact so copies can be sent
          there too when you enable that under Notification preferences.
        </p>
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Display name</FormLabel>
              <FormControl>
                <Input
                  autoComplete="name"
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
          name="phone"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Phone</FormLabel>
              <FormControl>
                <Input
                  type="tel"
                  autoComplete="tel"
                  placeholder="+61 …"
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
          name="contact_email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Contact email (optional)</FormLabel>
              <FormControl>
                <Input
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  placeholder="name@work.example"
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
              Saving…
            </>
          ) : (
            "Save changes"
          )}
        </Button>
      </form>
    </Form>
  );
}
