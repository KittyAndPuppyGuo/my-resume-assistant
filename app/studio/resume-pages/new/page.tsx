import { redirect } from "next/navigation";
import NewResumePageClient from "@/components/resume-pages/NewResumePageClient";
import { getCurrentUser } from "@/lib/supabase/auth";

export const dynamic = "force-dynamic";

export default async function NewResumePage({
  searchParams,
}: {
  searchParams: Promise<{ analysisId?: string | string[] }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/studio/resume-pages/new");
  const query = await searchParams;
  const initialAnalysisId =
    typeof query.analysisId === "string" ? query.analysisId : undefined;
  return <NewResumePageClient initialAnalysisId={initialAnalysisId} />;
}
