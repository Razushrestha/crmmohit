import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import {
  ChevronRight,
  FileType2,
  Gift,
  Palette,
  PhoneCall,
  Shield,
  UserCircle2,
} from "lucide-react";

import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { NotificationsPill } from "@/components/features/settings/notifications-pill";
import { cn } from "@/lib/utils";

type Props = {
  showOrgSections: boolean;
};

function ItemCard({
  href,
  icon: Icon,
  title,
  description,
  className,
}: {
  href: string;
  icon: LucideIcon;
  title: string;
  description: string;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "group block rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
    >
      <Card className="border-border/80 h-full border bg-gradient-to-b from-card to-card/50 shadow-sm transition-[border-color,box-shadow] group-hover:border-primary/25 group-hover:shadow-md">
        <CardHeader className="flex flex-row items-start justify-between space-y-0">
          <div className="space-y-1.5 pr-2">
            <div className="flex items-center gap-2">
              <div className="bg-muted/80 text-muted-foreground group-hover:text-primary group-hover:bg-primary/10 flex size-9 items-center justify-center rounded-lg transition-colors">
                <Icon className="size-4" aria-hidden />
              </div>
              <CardTitle className="text-base">{title}</CardTitle>
            </div>
            <CardDescription className="text-pretty pl-[2.75rem] text-[13px] leading-snug">
              {description}
            </CardDescription>
          </div>
          <ChevronRight
            className="text-muted-foreground mt-0.5 size-5 shrink-0 opacity-40 transition group-hover:translate-x-0.5 group-hover:opacity-100"
            aria-hidden
          />
        </CardHeader>
      </Card>
    </Link>
  );
}

/**
 * Central hub: account & organisation settings with a clear two-tier layout.
 */
export function SettingsLandingPage({ showOrgSections }: Props) {
  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          Settings
        </h1>
        <p className="text-muted-foreground mt-1 max-w-2xl text-pretty text-sm sm:text-base">
          Manage your profile, referral program, and notifications — and (for administrators) your
          organisation brand, naming rules, and roles.
        </p>
      </div>

      <section className="space-y-3">
        <h2 className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
          Your account
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <ItemCard
            href="/settings/profile"
            icon={UserCircle2}
            title="Profile"
            description="Name, phone, and sign-in security for you."
          />
          <ItemCard
            href="/settings/referral"
            icon={Gift}
            title="Referral"
            description="Your invite link, credit balance, and recent referral earnings."
          />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
          Notifications
        </h2>
        <Link
          href="/settings/notifications"
          className="group block rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <div className="border-violet-200/70 from-violet-100/70 to-violet-50/40 hover:border-violet-300/80 bg-gradient-to-br border bg-white/40 p-5 shadow-sm transition-[border-color,box-shadow] group-hover:shadow-md sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-3">
                <NotificationsPill />
                <p className="text-muted-foreground max-w-xl text-pretty text-sm leading-relaxed">
                  Email channels for requests, client activity, portal updates, and mention alerts —
                  all in one place.
                </p>
              </div>
              <ChevronRight
                className="text-muted-foreground mt-1 size-6 shrink-0 opacity-50 transition group-hover:translate-x-0.5 group-hover:opacity-100"
                aria-hidden
              />
            </div>
          </div>
        </Link>
      </section>

      {showOrgSections ? (
        <section className="space-y-3">
          <h2 className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
            Organisation
          </h2>
          <p className="text-muted-foreground -mt-0.5 max-w-2xl text-sm">
            Shown to administrators only. Changes can affect the whole
            team and the client experience.
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <ItemCard
              href="/settings/brand"
              icon={Palette}
              title="Brand"
              description="Logos, theme, client invitation email style, and UI defaults."
            />
            <ItemCard
              href="/settings/channels"
              icon={PhoneCall}
              title="Channels"
              description="SMS (Twilio, Telnyx, Plivo, and more), call-ready numbers, and upcoming WhatsApp."
            />
            <ItemCard
              href="/settings/filename-templates"
              icon={FileType2}
              title="Document naming"
              description="How filenames are built when people download or upload."
            />
            <ItemCard
              href="/settings/roles-permissions"
              icon={Shield}
              title="Roles & permissions"
              description="What Admin, Broker, and Operations can do in SmartDocs."
            />
          </div>
        </section>
      ) : null}

      {!showOrgSections ? (
        <p className="text-muted-foreground border-t pt-4 text-sm">
          Organisation options are only visible to people with the Admin role.{" "}
          Ask an admin if you need a role change.
        </p>
      ) : null}
    </div>
  );
}
