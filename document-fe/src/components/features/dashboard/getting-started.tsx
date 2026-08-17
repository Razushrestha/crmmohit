import * as React from "react";
import { CheckCircle2, Circle } from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

type Step = {
  title: string;
  description: string;
  done: boolean;
};

const steps: readonly Step[] = [
  {
    title: "Set up authentication",
    description:
      "Bearer tokens issued by Laravel Sanctum, stored in an httpOnly cookie by the Next.js BFF.",
    done: true,
  },
  {
    title: "Provision an organisation",
    description:
      "SmartDocs Demo is seeded with admin, broker, operations, and applicant users for end-to-end testing.",
    done: true,
  },
  {
    title: "Audit logging",
    description:
      "Every auth event lands in `audit_logs` with actor, tenant, IP, and user-agent.",
    done: true,
  },
  {
    title: "Create a request template",
    description:
      "Define the documents a client or applicant must submit, then reuse the template for every new request.",
    done: false,
  },
  {
    title: "Invite your first client",
    description:
      "Send the secure portal link via SMS and email to collect files without chasing attachments.",
    done: false,
  },
];

export function GettingStarted() {
  const completed = steps.filter((s) => s.done).length;
  const progress = Math.round((completed / steps.length) * 100);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle className="text-base">Getting started</CardTitle>
            <CardDescription>
              {completed} of {steps.length} milestones complete · {progress}%
            </CardDescription>
          </div>
        </div>
        <div
          className="bg-muted/70 mt-2 h-1.5 w-full overflow-hidden rounded-full"
          role="progressbar"
          aria-label="Onboarding progress"
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="bg-brand-gradient h-full rounded-full transition-all"
            style={{ width: `${progress}%` }}
          />
        </div>
      </CardHeader>
      <CardContent>
        <ol className="space-y-3">
          {steps.map((step) => (
            <li
              key={step.title}
              className={cn(
                "flex items-start gap-3 text-sm",
                step.done ? "opacity-80" : undefined,
              )}
            >
              {step.done ? (
                <CheckCircle2
                  className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                  aria-hidden
                />
              ) : (
                <Circle
                  className="text-muted-foreground mt-0.5 size-4 shrink-0"
                  aria-hidden
                />
              )}
              <div className="space-y-0.5">
                <p className="font-medium leading-none">{step.title}</p>
                <p className="text-muted-foreground text-xs leading-relaxed">
                  {step.description}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}
