import {
  apiError,
  apiOk,
  getApiUser,
  isValidSlug,
  readJsonObject,
  readTheme,
  readThemeConfig,
} from "@/lib/resume-pages/api";
import {
  deleteResumePage,
  getOwnedResumePage,
  updateResumePage,
} from "@/lib/resume-pages/repository";
import { normalizeResumeContent } from "@/lib/resume-pages/types";

export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ pageId: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  const user = await getApiUser();
  if (!user) return apiError("UNAUTHORIZED", "登录状态已失效。", 401);
  const { pageId } = await context.params;
  const page = await getOwnedResumePage(user.id, pageId);
  if (!page) return apiError("NOT_FOUND", "没有找到这个主页。", 404);
  return apiOk({ page });
}

export async function PATCH(request: Request, context: RouteContext) {
  const user = await getApiUser();
  if (!user) return apiError("UNAUTHORIZED", "登录状态已失效。", 401);
  const { pageId } = await context.params;
  const body = await readJsonObject(request);
  if (!body) return apiError("INVALID_JSON", "请求内容格式不正确。");

  const title =
    typeof body.title === "string" ? body.title.trim().slice(0, 100) : "";
  const slug =
    typeof body.slug === "string" ? body.slug.trim().toLowerCase() : "";
  const revision =
    typeof body.revision === "number" && Number.isInteger(body.revision)
      ? body.revision
      : 0;
  if (!title) return apiError("INVALID_TITLE", "请填写主页管理标题。");
  if (!isValidSlug(slug)) {
    return apiError(
      "INVALID_SLUG",
      "短地址需为 2–48 位小写字母、数字或连字符，且不能以连字符开头、结尾或连续出现。",
    );
  }
  if (revision <= 0) return apiError("INVALID_REVISION", "版本号无效。");
  if (
    !body.content ||
    typeof body.content !== "object" ||
    Array.isArray(body.content)
  ) {
    return apiError("INVALID_CONTENT", "主页内容格式不正确。");
  }
  const serialized = JSON.stringify(body.content);
  if (serialized.length > 350_000) {
    return apiError("CONTENT_TOO_LARGE", "主页内容过长，请精简部分文字。");
  }

  const themeKey = readTheme(body.themeKey, "clean-pro");
  const themeConfig = readThemeConfig(themeKey, body.themeConfig);
  const content = normalizeResumeContent(body.content);
  const result = await updateResumePage(user.id, pageId, {
    title,
    slug,
    content,
    themeKey,
    themeConfig,
    revision,
  });
  if (!result.ok) {
    if (result.reason === "not_found") {
      return apiError("NOT_FOUND", "没有找到这个主页。", 404);
    }
    if (result.reason === "slug_taken") {
      return apiError("SLUG_TAKEN", "这个短地址已被你的其他主页使用。", 409);
    }
    return apiError(
      "REVISION_CONFLICT",
      "主页已在其他窗口更新，请刷新后继续编辑。",
      409,
    );
  }
  return apiOk({ page: result.page });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const user = await getApiUser();
  if (!user) return apiError("UNAUTHORIZED", "登录状态已失效。", 401);
  const { pageId } = await context.params;
  const result = await deleteResumePage(user.id, pageId);
  if (result === "not_found") {
    return apiError("NOT_FOUND", "没有找到这个主页。", 404);
  }
  return apiOk({ deleted: true });
}
