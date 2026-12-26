import {
  apiError,
  apiOk,
  getApiUser,
  isValidSlug,
  isValidUsername,
  readJsonObject,
} from "@/lib/resume-pages/api";
import { publishResumePage } from "@/lib/resume-pages/repository";
import { hasProAccess } from "@/lib/waffo/repository";

export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ pageId: string }>;
}

export async function POST(request: Request, context: RouteContext) {
  const user = await getApiUser();
  if (!user) return apiError("UNAUTHORIZED", "登录状态已失效。", 401);
  if (!(await hasProAccess(user.id))) {
    return apiError(
      "SUBSCRIPTION_REQUIRED",
      "发布或更新公开主页需要开通 AI 简历会员。",
      402,
    );
  }
  const { pageId } = await context.params;
  const body = await readJsonObject(request);
  if (!body) return apiError("INVALID_JSON", "请求内容格式不正确。");

  const username =
    typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
  const slug =
    typeof body.slug === "string" ? body.slug.trim().toLowerCase() : "";
  const expectedRevision =
    typeof body.expectedRevision === "number" &&
    Number.isInteger(body.expectedRevision)
      ? body.expectedRevision
      : 0;
  if (!isValidUsername(username)) {
    return apiError(
      "INVALID_USERNAME",
      "用户名需为 3–30 位小写字母、数字或连字符，且不能使用系统保留名称。",
    );
  }
  if (!isValidSlug(slug)) {
    return apiError("INVALID_SLUG", "主页短地址格式不正确。");
  }
  if (expectedRevision <= 0) {
    return apiError("INVALID_REVISION", "版本号无效。");
  }

  const result = await publishResumePage(user.id, pageId, {
    username,
    slug,
    isIndexable: body.isIndexable !== false,
    expectedRevision,
  });
  if (!result.ok) {
    switch (result.reason) {
      case "not_found":
        return apiError("NOT_FOUND", "没有找到这个主页。", 404);
      case "conflict":
        return apiError(
          "REVISION_CONFLICT",
          "草稿版本已变化，请保存最新内容后再发布。",
          409,
        );
      case "invalid_content":
        return apiError(
          "PUBLISH_CHECK_FAILED",
          result.details?.join("；") || "发布前检查未通过。",
          422,
        );
      case "username_locked":
        return apiError(
          "USERNAME_LOCKED",
          result.username
            ? `用户名已锁定为 ${result.username}`
            : "用户名首次发布后已锁定，请继续使用原用户名。",
          409,
        );
      case "username_taken":
        return apiError("USERNAME_TAKEN", "这个用户名已被使用，请换一个。", 409);
      case "slug_taken":
        return apiError("SLUG_TAKEN", "这个短地址已被你的其他主页使用。", 409);
    }
  }
  return apiOk({
    username: result.username,
    slug: result.slug,
    publishedAt: result.publishedAt,
    isIndexable: result.isIndexable,
    path: `/p/${result.username}/${result.slug}`,
  });
}
