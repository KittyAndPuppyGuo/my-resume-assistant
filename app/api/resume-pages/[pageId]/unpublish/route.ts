import { apiError, apiOk, getApiUser } from "@/lib/resume-pages/api";
import { unpublishResumePage } from "@/lib/resume-pages/repository";

export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ pageId: string }>;
}

export async function POST(_request: Request, context: RouteContext) {
  const user = await getApiUser();
  if (!user) return apiError("UNAUTHORIZED", "登录状态已失效。", 401);
  const { pageId } = await context.params;
  const result = await unpublishResumePage(user.id, pageId);
  if (result === "not_found") {
    return apiError("NOT_FOUND", "没有找到这个主页。", 404);
  }
  return apiOk({ published: false });
}
