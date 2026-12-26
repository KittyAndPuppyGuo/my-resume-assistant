import { redirect } from "next/navigation";
import ResumePageList from "@/components/resume-pages/ResumePageList";
import {
  getProfileUsername,
  listResumePages,
} from "@/lib/resume-pages/repository";
import { getCurrentUser } from "@/lib/supabase/auth";

export const dynamic = "force-dynamic";

export default async function ResumePagesLibraryPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/studio/resume-pages");
  const [pages, username] = await Promise.all([
    listResumePages(user.id),
    getProfileUsername(user.id),
  ]);
  return <ResumePageList initialPages={pages} username={username} />;
}
