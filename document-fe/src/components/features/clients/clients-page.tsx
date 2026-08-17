"use client";

import Link from "next/link";
import { useMemo } from "react";
import { PhoneCall } from "lucide-react";
import { toast } from "sonner";
import { useMutation } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { http } from "@/lib/api/http";
import { ApiError } from "@/lib/api/errors";

import { useRequests } from "@/hooks/use-requests";

export function ClientsPage() {
  const query = useRequests({ per_page: 100, state: "all", page: 1 });
  const callClient = useMutation({
    mutationFn: (input: { phone: string; name: string }) =>
      http<{ placed: boolean }>("/api/clients/call", { method: "POST", body: input }),
  });

  const clients = useMemo(() => {
    const map = new Map<string, { name: string; email: string | null; phone: string | null; requests: number }>();
    for (const r of query.data?.items ?? []) {
      const key = (r.primary_applicant.email ?? r.primary_applicant.name).toLowerCase();
      const prev = map.get(key);
      if (prev) {
        prev.requests += 1;
        if (!prev.phone && r.primary_applicant.phone) {
          prev.phone = r.primary_applicant.phone;
        }
      } else {
        map.set(key, {
          name: r.primary_applicant.name,
          email: r.primary_applicant.email,
          phone: r.primary_applicant.phone,
          requests: 1,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.requests - a.requests);
  }, [query.data?.items]);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Clients</h1>
        <p className="text-muted-foreground text-sm">Primary applicants derived from your request portfolio.</p>
      </header>
      <section className="rounded-md border overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted/30 border-b">
            <tr>
              <th className="p-3">Name</th>
              <th className="p-3">Email</th>
              <th className="p-3">Phone</th>
              <th className="p-3">Requests</th>
            </tr>
          </thead>
          <tbody>
            {clients.map((c) => (
              <tr key={`${c.name}-${c.email ?? ""}`} className="border-b last:border-0">
                <td className="p-3 font-medium">{c.name}</td>
                <td className="p-3 text-muted-foreground">{c.email ?? "-"}</td>
                <td className="p-3">
                  {c.phone ? (
                    <div className="flex items-center gap-2">
                      <span className="text-muted-foreground">{c.phone}</span>
                      <Button
                        size="icon"
                        variant="ghost"
                        className={`h-7 w-7 ${callClient.isPending ? "text-blue-600" : "text-black hover:text-emerald-600"}`}
                        disabled={callClient.isPending}
                        onClick={() => {
                          callClient.mutate(
                            { phone: c.phone ?? "", name: c.name },
                            {
                              onSuccess: () => toast.success(`Calling ${c.name}...`),
                              onError: (error) => {
                                const message =
                                  error instanceof ApiError
                                    ? error.message
                                    : "Could not place system call.";
                                toast.error(message);
                              },
                            },
                          );
                        }}
                      >
                        <PhoneCall className="size-4" aria-hidden />
                      </Button>
                    </div>
                  ) : (
                    <span className="text-muted-foreground">-</span>
                  )}
                </td>
                <td className="p-3">{c.requests}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <p className="text-muted-foreground text-xs">
        For full lifecycle detail, open the <Link className="text-primary" href="/requests">Requests</Link> workbench.
      </p>
    </div>
  );
}
