import Link from "next/link";
import { redirect } from "next/navigation";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { BusinessRegistryPanel } from "@/components/features/platform/business-registry-panel";
import { platformApi } from "@/lib/api/platform.api";
import { getSession } from "@/lib/auth/session";
import { AppPermission, userHasPermission } from "@/lib/permissions";

type Props = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function TemplateBusinessRegistryPage({ searchParams }: Props) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!userHasPermission(session.user, AppPermission.PlatformTenantsRead)) {
    redirect("/");
  }

  const canManage = userHasPermission(
    session.user,
    AppPermission.PlatformTenantsManage,
  );

  const query = (await searchParams) ?? {};
  const noticeRaw = Array.isArray(query.notice) ? query.notice[0] : query.notice;
  const industryNotice =
    noticeRaw === "industry_created" ||
    noticeRaw === "industry_updated" ||
    noticeRaw === "industry_deleted"
      ? noticeRaw
      : null;

  const industryErrorRaw = Array.isArray(query.industry_error)
    ? query.industry_error[0]
    : query.industry_error;
  let industryErrorMessage: string | null = null;
  if (typeof industryErrorRaw === "string" && industryErrorRaw.length > 0) {
    try {
      industryErrorMessage = decodeURIComponent(industryErrorRaw);
    } catch {
      industryErrorMessage = industryErrorRaw;
    }
  }

  const industries = await platformApi.listDocumentBlueprintIndustries(session.token);

  return (
    <div className="space-y-5">
      {industryNotice ? (
        <Alert className="border-emerald-200 bg-emerald-50/90 text-emerald-950">
          <AlertDescription>
            {industryNotice === "industry_created"
              ? "Business type created — it appears in the list below."
              : industryNotice === "industry_updated"
                ? "Business type updated."
                : "Business type deleted."}
          </AlertDescription>
        </Alert>
      ) : null}
      {industryErrorMessage ? (
        <Alert variant="destructive">
          <AlertDescription>{industryErrorMessage}</AlertDescription>
        </Alert>
      ) : null}

      <Card className="border-slate-200/80 bg-white/95 shadow-sm">
        <CardContent className="space-y-4 pt-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-2xl font-semibold">Business registry</h1>
              <p className="text-muted-foreground mt-1 text-sm">
                Add and manage business types used for tenant defaults. Categories and documents are
                configured under{" "}
                <Link
                  href="/templates"
                  className="text-brand-700 font-medium underline underline-offset-2"
                >
                  Categories &amp; documents
                </Link>
                .
              </p>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link href="/templates">Categories &amp; documents</Link>
            </Button>
          </div>
          <Badge variant="secondary" className="rounded-full px-3 py-1">
            {industries.items.length} business type
            {industries.items.length === 1 ? "" : "s"} registered
          </Badge>
        </CardContent>
      </Card>

      <BusinessRegistryPanel industries={industries.items} canManage={canManage} />
    </div>
  );
}
