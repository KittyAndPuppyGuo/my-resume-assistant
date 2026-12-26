import { headers } from "next/headers";
import { redirect } from "next/navigation";
import StudioNav from "@/components/studio/StudioNav";
import { getCurrentUser } from "@/lib/supabase/auth";

export const dynamic = "force-dynamic";

export default async function StudioLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) {
    const requestHeaders = await headers();
    const pathname =
      requestHeaders.get("x-pathname") || "/studio/resume-pages";
    redirect(`/login?next=${encodeURIComponent(pathname)}`);
  }

  return (
    <div className="studio-frame">
      <StudioNav userEmail={user.email ?? "已登录用户"} />
      <div className="studio-main">{children}</div>
    </div>
  );
}
