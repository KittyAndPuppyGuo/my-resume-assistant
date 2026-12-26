import BillingSuccessClient from "@/components/billing/BillingSuccessClient";

export const dynamic = "force-dynamic";

const PAGE_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export default async function BillingSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ pageId?: string | string[] }>;
}) {
  const query = await searchParams;
  const pageId =
    typeof query.pageId === "string" && PAGE_ID_PATTERN.test(query.pageId)
      ? query.pageId
      : null;
  return <BillingSuccessClient pageId={pageId} />;
}
