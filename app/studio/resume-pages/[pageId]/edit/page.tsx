import { notFound, redirect } from "next/navigation";
import ResumePageEditor from "@/components/resume-pages/ResumePageEditor";
import {
  getOwnedResumePage,
  getProfileUsername,
} from "@/lib/resume-pages/repository";
import { getCurrentUser } from "@/lib/supabase/auth";
import { hasProAccess } from "@/lib/waffo/repository";

export const dynamic = "force-dynamic";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export default async function ResumePageEditorPage({
  params,
}: {
  params: Promise<{ pageId: string }>;
}) {
  const { pageId } = await params;
  const user = await getCurrentUser();
  if (!user) {
    redirect(
      `/login?next=${encodeURIComponent(
        `/studio/resume-pages/${pageId}/edit`,
      )}`,
    );
  }
  if (!UUID_PATTERN.test(pageId)) notFound();
  const [page, username, isPro] = await Promise.all([
    getOwnedResumePage(user.id, pageId),
    getProfileUsername(user.id),
    hasProAccess(user.id),
  ]);
  if (!page) notFound();
  return (
    <ResumePageEditor
      initialPage={page}
      userEmail={user.email ?? ""}
      username={username}
      isPro={isPro}
    />
  );
}
