import * as React from "react";
import { Sparkles } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import type { AuthUser } from "@/lib/api/schemas/auth";

type Props = { user: AuthUser };

export function WelcomeBanner({ user }: Props) {
  const firstName = user.name.split(/\s+/)[0] ?? user.name;
  const role = user.roles[0]?.replace(/_/g, " ") ?? "member";

  return (
    <section className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
      <div className="space-y-1.5">
        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="gap-1 rounded-full">
            <Sparkles className="size-3" aria-hidden />
            Batch 1 · Authentication
          </Badge>
        </div>
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
          Welcome back, {firstName}
        </h1>
        <p className="text-muted-foreground max-w-2xl text-sm leading-relaxed">
          You&apos;re signed in as a <span className="text-foreground font-medium capitalize">{role}</span>
          {user.organization ? (
            <>
              {" "}
              at{" "}
              <span className="text-foreground font-medium">
                {user.organization.name}
              </span>
            </>
          ) : null}
          .
        </p>
      </div>
    </section>
  );
}
