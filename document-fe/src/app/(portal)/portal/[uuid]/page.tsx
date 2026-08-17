import { PortalPage } from "@/components/features/portal/portal-page";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function Page({
  params,
}: {
  params: Promise<{ uuid: string }>;
}) {
  const { uuid } = await params;
  return <PortalPage requestUuid={uuid} />;
}
