"use client";

import { Check, X } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const ROLE_CARDS: Array<{
  key: string;
  title: string;
  description: string;
  bullets: string[];
}> = [
  {
    key: "super-admin",
    title: "Super Admin",
    description: "Full platform control across every screen and action.",
    bullets: ["All sections", "Manage operators", "Manage tenants", "Audit access"],
  },
  {
    key: "finance-admin",
    title: "Finance Admin",
    description: "Billing-led operator with analytics visibility.",
    bullets: ["Billing full", "Dashboard read", "Analytics read"],
  },
  {
    key: "support-agent",
    title: "Support Agent",
    description: "Ticket and tenant support workflows.",
    bullets: ["Tenants read", "Support full", "Billing read-only"],
  },
  {
    key: "compliance-officer",
    title: "Compliance Officer",
    description: "Security and policy monitoring controls.",
    bullets: ["Compliance full", "Audit full", "Tenants read"],
  },
  {
    key: "read-only",
    title: "Read-Only",
    description: "Executive-style visibility without mutating actions.",
    bullets: ["Dashboard read", "Analytics read", "Tenants read"],
  },
];

const MATRIX = [
  {
    action: "Dashboard",
    "super-admin": true,
    "finance-admin": true,
    "support-agent": false,
    "compliance-officer": false,
    "read-only": true,
  },
  {
    action: "Tenants",
    "super-admin": true,
    "finance-admin": false,
    "support-agent": true,
    "compliance-officer": true,
    "read-only": true,
  },
  {
    action: "Billing",
    "super-admin": true,
    "finance-admin": true,
    "support-agent": true,
    "compliance-officer": false,
    "read-only": false,
  },
  {
    action: "Support Console",
    "super-admin": true,
    "finance-admin": false,
    "support-agent": true,
    "compliance-officer": false,
    "read-only": false,
  },
  {
    action: "Compliance",
    "super-admin": true,
    "finance-admin": false,
    "support-agent": false,
    "compliance-officer": true,
    "read-only": false,
  },
  {
    action: "Audit Logs",
    "super-admin": true,
    "finance-admin": false,
    "support-agent": false,
    "compliance-officer": true,
    "read-only": false,
  },
];

function Cell({ on }: { on: boolean }) {
  return on ? (
    <Check className="mx-auto size-4 text-emerald-600" aria-label="allowed" />
  ) : (
    <X className="mx-auto size-4 text-slate-300" aria-label="not allowed" />
  );
}

export function PlatformTeamRbacMatrix() {
  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
        {ROLE_CARDS.map((card) => (
          <Card key={card.key}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">{card.title}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <p className="text-muted-foreground text-xs">{card.description}</p>
              <ul className="space-y-1">
                {card.bullets.map((bullet) => (
                  <li key={bullet} className="text-xs">
                    {bullet}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Permission matrix</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="text-muted-foreground text-xs uppercase">
                <th className="p-2 text-left font-medium">Screen / Action</th>
                <th className="p-2 text-center font-medium">Super Admin</th>
                <th className="p-2 text-center font-medium">Finance</th>
                <th className="p-2 text-center font-medium">Support</th>
                <th className="p-2 text-center font-medium">Compliance</th>
                <th className="p-2 text-center font-medium">Read-Only</th>
              </tr>
            </thead>
            <tbody>
              {MATRIX.map((row) => (
                <tr key={row.action} className="border-border/60 border-t">
                  <td className="p-2 font-medium">{row.action}</td>
                  <td className="p-2">
                    <Cell on={row["super-admin"]} />
                  </td>
                  <td className="p-2">
                    <Cell on={row["finance-admin"]} />
                  </td>
                  <td className="p-2">
                    <Cell on={row["support-agent"]} />
                  </td>
                  <td className="p-2">
                    <Cell on={row["compliance-officer"]} />
                  </td>
                  <td className="p-2">
                    <Cell on={row["read-only"]} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}

