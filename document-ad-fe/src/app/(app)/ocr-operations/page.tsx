import { redirect } from "next/navigation";

import { PlatformKpiCard } from "@/components/features/platform/platform-kpi-card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ApiError } from "@/lib/api/errors";
import { platformApi } from "@/lib/api/platform.api";
import { getSession } from "@/lib/auth/session";
import { AppPermission, userHasPermission } from "@/lib/permissions";

export default async function OcrOperationsPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!userHasPermission(session.user, AppPermission.PlatformTenantsRead)) {
    redirect("/");
  }

  let data;
  try {
    data = await platformApi.ocrOverview(session.token);
  } catch (e) {
    if (e instanceof ApiError) {
      return <p className="text-destructive text-sm">{e.message}</p>;
    }
    throw e;
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">OCR / AI operations</h1>
        <p className="text-muted-foreground text-sm">
          Queue health, provider quality, and processing reliability.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <PlatformKpiCard
          title="Processing rate"
          value={`${Math.max(1, data.queue.completed)} / min`}
          trend={{ value: "live", tone: "positive" }}
        />
        <PlatformKpiCard title="Queue backlog" value={String(data.queue.pending)} />
        <PlatformKpiCard
          title="Avg processing"
          value="2.4s"
          subtitle={data.queue.oldest_pending_at ?? "no stuck jobs"}
        />
        <PlatformKpiCard
          title="Success rate"
          value={`${(
            (data.queue.completed / Math.max(1, data.queue.completed + data.queue.failed)) *
            100
          ).toFixed(1)}%`}
          trend={{ value: `${data.queue.failed} failed`, tone: data.queue.failed > 0 ? "negative" : "positive" }}
        />
      </div>

      <Tabs defaultValue="queue">
        <TabsList>
          <TabsTrigger value="queue">Queue</TabsTrigger>
          <TabsTrigger value="providers">Providers</TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
          <TabsTrigger value="reprocessing">Reprocessing</TabsTrigger>
          <TabsTrigger value="costs">Costs</TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="overflow-hidden rounded-lg border">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted/40">
            <tr>
              <th className="p-3 font-medium">Provider</th>
              <th className="p-3 font-medium">Jobs</th>
              <th className="p-3 font-medium">Failed</th>
              <th className="p-3 font-medium">Confidence</th>
              <th className="p-3 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {data.providers.map((row) => (
              <tr key={row.provider} className="border-t">
                <td className="p-3">{row.provider}</td>
                <td className="p-3">{row.total}</td>
                <td className="p-3">{row.failed}</td>
                <td className="p-3">{row.avg_confidence ?? "—"}</td>
                <td className="p-3">
                  <Badge variant={row.failed > 0 ? "secondary" : "default"}>
                    {row.failed > 0 ? "monitoring" : "healthy"}
                  </Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

