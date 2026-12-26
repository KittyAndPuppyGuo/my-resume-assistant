import {
  apiError,
  apiOk,
  getApiUser,
  readJsonObject,
  readTheme,
  readThemeConfig,
} from "@/lib/resume-pages/api";
import {
  createAnalysisResumePage,
  createPdfResumePage,
  listResumePages,
} from "@/lib/resume-pages/repository";

export const runtime = "nodejs";

export async function GET() {
  const user = await getApiUser();
  if (!user) return apiError("UNAUTHORIZED", "登录状态已失效。", 401);
  const pages = await listResumePages(user.id);
  return apiOk({ pages });
}

export async function POST(request: Request) {
  const user = await getApiUser();
  if (!user) return apiError("UNAUTHORIZED", "请先登录后再创建主页。", 401);
  const body = await readJsonObject(request);
  if (!body) return apiError("INVALID_JSON", "请求内容格式不正确。");

  const sourceKind = body.sourceKind;
  const themeKey = readTheme(body.themeKey, "clean-pro");
  const themeConfig = readThemeConfig(themeKey, body.themeConfig);
  const targetRole =
    typeof body.targetRole === "string"
      ? body.targetRole.trim().slice(0, 80)
      : "";

  try {
    if (sourceKind === "analysis") {
      const analysisId =
        typeof body.analysisId === "string" ? body.analysisId.trim() : "";
      if (!analysisId) {
        return apiError("INVALID_INPUT", "请选择一条分析记录。");
      }
      const page = await createAnalysisResumePage(user.id, {
        analysisId,
        targetRole,
        themeKey,
        themeConfig,
      });
      if (!page) {
        return apiError(
          "SOURCE_NOT_FOUND",
          "没有找到这条分析记录，请刷新后重试。",
          404,
        );
      }
      return apiOk({ page }, 201);
    }

    if (sourceKind === "pdf") {
      const resumeText =
        typeof body.resumeText === "string" ? body.resumeText.trim() : "";
      const fileName =
        typeof body.fileName === "string" ? body.fileName.trim() : "";
      if (resumeText.length < 40) {
        return apiError(
          "INVALID_RESUME",
          "没有读取到足够的简历文字，请换一份文本型 PDF。",
        );
      }
      if (resumeText.length > 300_000) {
        return apiError("RESUME_TOO_LONG", "简历文字过长，请精简后重试。");
      }
      const page = await createPdfResumePage(user.id, {
        resumeText,
        fileName: fileName.slice(0, 180) || "上传简历.pdf",
        targetRole,
        themeKey,
        themeConfig,
      });
      return apiOk({ page }, 201);
    }

    return apiError("INVALID_SOURCE", "请选择 PDF 简历或已有分析记录。");
  } catch {
    return apiError("CREATE_FAILED", "创建草稿失败，请稍后重试。", 500);
  }
}
