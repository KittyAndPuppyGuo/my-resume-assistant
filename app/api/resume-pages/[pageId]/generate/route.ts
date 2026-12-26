import {
  apiError,
  apiOk,
  getApiUser,
} from "@/lib/resume-pages/api";
import {
  generateResumePageContent,
  ResumeGenerationError,
} from "@/lib/resume-pages/ai";
import {
  claimGeneration,
  completeGeneration,
  failGeneration,
  getGenerationContext,
  getOwnedResumePage,
} from "@/lib/resume-pages/repository";

export const runtime = "nodejs";
export const maxDuration = 60;

interface RouteContext {
  params: Promise<{ pageId: string }>;
}

export async function POST(_request: Request, context: RouteContext) {
  const user = await getApiUser();
  if (!user) return apiError("UNAUTHORIZED", "登录状态已失效。", 401);
  const { pageId } = await context.params;
  const claim = await claimGeneration(user.id, pageId);
  if (claim === "not_found") {
    return apiError("NOT_FOUND", "没有找到这个主页。", 404);
  }
  if (claim === "busy") {
    return apiError("GENERATION_BUSY", "这个主页正在生成中，请稍候。", 409);
  }

  const source = await getGenerationContext(user.id, pageId);
  if (!source) {
    await failGeneration(user.id, pageId, "没有找到内容来源");
    return apiError("SOURCE_NOT_FOUND", "没有找到内容来源。", 404);
  }
  try {
    const generated = await generateResumePageContent(source);
    const page = await completeGeneration(
      user.id,
      pageId,
      generated.content,
      generated.totalTokens,
    );
    if (!page) {
      return apiError("NOT_FOUND", "主页已被删除。", 404);
    }
    return apiOk({ page });
  } catch (error) {
    const generationError =
      error instanceof ResumeGenerationError
        ? error
        : new ResumeGenerationError(
            "GENERATION_FAILED",
            "生成失败，请稍后重试。",
            500,
          );
    const existing = await getOwnedResumePage(user.id, pageId);
    if (existing?.generationStatus === "generating") {
      await failGeneration(
        user.id,
        pageId,
        generationError.message,
      );
    }
    return apiError(
      generationError.code,
      generationError.message,
      generationError.status,
    );
  }
}
