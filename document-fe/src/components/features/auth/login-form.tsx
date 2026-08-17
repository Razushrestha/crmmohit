"use client";

import { useRouter, useSearchParams } from "next/navigation";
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
import { applyApiValidation, toUserMessage } from "@/lib/api/form-errors";
import { loginInputSchema, type LoginInput } from "@/lib/api/schemas/auth";
import { getPostAuthDestination } from "@/lib/auth/post-auth-destination";
import { useLogin } from "@/hooks/use-auth";

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const nextQuery = params.get("next");

  const login = useLogin();

  const form = useForm<LoginInput>({
    resolver: zodResolver(loginInputSchema),
    defaultValues: { email: "", password: "" },
    mode: "onSubmit",
  });

  async function onSubmit(values: LoginInput) {
    try {
      const { user } = await login.mutateAsync(values);
      toast.success("Signed in successfully.");
      const required = getPostAuthDestination(user);
      const destination =
        required === "/onboarding/business-type"
          ? required
          : nextQuery &&
              nextQuery.startsWith("/") &&
              !nextQuery.startsWith("//")
            ? nextQuery
            : required;
      router.replace(destination);
      router.refresh();
    } catch (error) {
      if (!applyApiValidation(error, form.setError)) {
        toast.error(toUserMessage(error));
      }
    }
  }

  const isSubmitting = login.isPending || form.formState.isSubmitting;

  return (
    <Form {...form}>
      <form
        noValidate
        // Defence in depth: `method="post"` guarantees that any native
        // fallback submission (e.g. a click before React has hydrated)
        // carries credentials in the request body rather than the URL.
        // React 19 treats a string `action` as a progressive-enhancement
        // target and skips `onSubmit` interception, so we deliberately
        // omit `action` and drive the flow through the BFF client via
        // `onSubmit` — the pre-hydration fallback still POSTs to the
        // current URL (the login page), which simply re-renders rather
        // than leaking secrets.
        method="post"
        onSubmit={form.handleSubmit(onSubmit)}
        className="space-y-5"
        aria-label="Sign in"
      >
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Work email</FormLabel>
              <FormControl>
                <Input
                  type="email"
                  autoComplete="email"
                  placeholder="you@firm.com"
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
              <FormLabel>Password</FormLabel>
              <FormControl>
                <Input
                  type="password"
                  autoComplete="current-password"
                  placeholder="••••••••"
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
              Signing in…
            </>
          ) : (
            "Sign in"
          )}
        </Button>
        {process.env.NODE_ENV === "development" ? (
          <p className="text-muted-foreground border-border bg-muted/40 rounded-md border px-3 py-2 text-xs leading-relaxed">
            <span className="font-medium text-foreground">Demo tenant admin</span> (after{" "}
            <code className="rounded bg-muted px-1 py-0.5 text-[11px]">
              php artisan migrate:fresh --seed
            </code>
            ):{" "}
            <code className="text-[11px]">admin@smartdocs.local</code> /{" "}
            <code className="text-[11px]">ChangeMe!123</code>
            . Platform staff use the admin console app, not this portal.
          </p>
        ) : null}
      </form>
    </Form>
  );
}
