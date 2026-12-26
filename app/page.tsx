import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import HomeApp from "@/components/HomeApp";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  return <HomeApp userEmail={user.email ?? "已登录用户"} />;
}
