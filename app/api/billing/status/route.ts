import { apiError, apiOk, getApiUser } from "@/lib/resume-pages/api";
import { isWaffoApiConfigured } from "@/lib/waffo/config";
import { getUserBillingStatus } from "@/lib/waffo/repository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getApiUser();
  if (!user) {
    return apiError("UNAUTHORIZED", "登录状态已失效。", 401);
  }
  const status = await getUserBillingStatus(user.id);
  return apiOk({
    ...status,
    configured: isWaffoApiConfigured(),
  });
}
