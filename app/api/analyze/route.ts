import { NextResponse } from "next/server";
import type {
  AnalysisResult,
  InterviewQuestion,
  MatchDimension,
} from "@/lib/types";
import { createClient } from "@/lib/supabase/server";
import { getDb } from "@/lib/db";

export const runtime = "nodejs";

const DEEPSEEK_URL = "https://api.deepseek.com/chat/completions";
const DEEPSEEK_MODEL = process.env.DEEPSEEK_MODEL || "deepseek-chat";

function errorResponse(code: string, message: string, status = 500) {
  return NextResponse.json(
    { ok: false, error: { code, message } },
    { status },
  );
}

function clampScore(value: unknown): number {
  const numberValue = Number(value);
  if (!Number.isFinite(numberValue)) return 0;
  return Math.max(0, Math.min(100, Math.round(numberValue)));
}

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => String(item ?? "").trim())
    .filter((item) => item.length > 0);
}

function parseInterviewQuestions(value: unknown): InterviewQuestion[] {
  if (!Array.isArray(value)) return [];
  return value
    .slice(0, 10)
    .map((item) => {
      const record =
        item && typeof item === "object"
          ? (item as Record<string, unknown>)
          : {};
      return {
        question: String(record.question ?? "").trim(),
        referenceAnswer: String(record.referenceAnswer ?? "").trim(),
      };
    })
    .filter((item) => item.question.length > 0);
}

function parseMatchDimensions(value: unknown): MatchDimension[] {
  if (!Array.isArray(value)) return [];

  return value
    .slice(0, 6)
    .map((item) => {
      const record =
        item && typeof item === "object"
          ? (item as Record<string, unknown>)
          : {};
      return {
        name: String(record.name ?? "").trim(),
        resumeScore: clampScore(record.resumeScore),
        requirementScore: clampScore(record.requirementScore),
      };
    })
    .filter((item) => item.name.length > 0);
}

function parseAnalysis(raw: unknown): AnalysisResult {
  const record =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};

  return {
    matchScore: clampScore(record.matchScore),
    matchSummary: String(record.matchSummary ?? "").trim(),
    strengths: toStringArray(record.strengths),
    gaps: toStringArray(record.gaps),
    optimizationSuggestions: toStringArray(record.optimizationSuggestions),
    coverLetter: String(record.coverLetter ?? "").trim(),
    interviewQuestions: parseInterviewQuestions(record.interviewQuestions),
    matchDimensions: parseMatchDimensions(record.matchDimensions),
  };
}

function buildSystemPrompt() {
  return [
    "你是一名资深求职顾问，擅长中文简历诊断、岗位匹配和面试辅导。",
    "请只返回一个合法 JSON 对象，不要输出 Markdown、解释或任何 JSON 以外的文字。",
    "JSON 结构必须完全符合以下字段：",
    '{"matchScore": 0到100的整数, "matchSummary": "整体匹配评价", "strengths": ["与岗位匹配的优势"], "gaps": ["与岗位要求的差距"], "optimizationSuggestions": ["可执行的简历优化建议"], "coverLetter": "针对该岗位的中文求职信全文", "interviewQuestions": [{"question": "面试问题", "referenceAnswer": "参考回答"}], "matchDimensions": [{"name": "维度名", "resumeScore": 0到100的整数, "requirementScore": 0到100的整数}]}',
    "interviewQuestions 必须恰好包含 10 条。",
    "matchDimensions 必须恰好包含 6 个维度：技术能力、工作经验、项目经验、学历背景、沟通协作、岗位契合度；resumeScore 表示简历在该维度的得分，requirementScore 表示岗位在该维度的要求强度，均为 0 到 100 的整数。",
    "所有文案使用简体中文，语言具体、务实，避免空话套话。",
  ].join("\n");
}

export async function POST(request: Request) {
  let body: {
    resumeText?: unknown;
    jobDescription?: unknown;
    resumeFileName?: unknown;
  } = {};
  try {
    body = await request.json();
  } catch {
    return errorResponse("INVALID_JSON", "请求格式不正确，请刷新页面后重试。", 400);
  }

  const resumeText =
    typeof body.resumeText === "string" ? body.resumeText.trim() : "";
  const jobDescription =
    typeof body.jobDescription === "string"
      ? body.jobDescription.trim()
      : "";
  const resumeFileName =
    typeof body.resumeFileName === "string" ? body.resumeFileName.trim() : "";

  if (!resumeText || !jobDescription) {
    return errorResponse(
      "INVALID_INPUT",
      "请先上传简历并粘贴目标岗位描述。",
      400,
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return errorResponse("UNAUTHORIZED", "请先登录后再进行分析。", 401);
  }

  const apiKey = process.env.DEEPSEEK_API_KEY;
  if (!apiKey) {
    return errorResponse(
      "MISSING_API_KEY",
      "服务端未配置 DeepSeek API Key，请在 .env.local 中填写后重启项目。",
    );
  }

  try {
    const upstream = await fetch(DEEPSEEK_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: DEEPSEEK_MODEL,
        messages: [
          { role: "system", content: buildSystemPrompt() },
          {
            role: "user",
            content: `简历文本：\n${resumeText}\n\n目标岗位描述：\n${jobDescription}`,
          },
        ],
        response_format: { type: "json_object" },
        temperature: 0.6,
      }),
      signal: AbortSignal.timeout(60_000),
    });

    if (!upstream.ok) {
      return errorResponse(
        "UPSTREAM_ERROR",
        "分析服务暂时不可用，请稍后重试。",
        upstream.status >= 500 ? 502 : 500,
      );
    }

    const payload = (await upstream.json()) as {
      choices?: Array<{ message?: { content?: unknown } }>;
      usage?: { total_tokens?: number };
    };
    const content = payload.choices?.[0]?.message?.content;

    if (typeof content !== "string" || content.trim().length === 0) {
      return errorResponse("EMPTY_RESULT", "AI 没有返回内容，请重试一次。");
    }

    const cleaned = content
      .trim()
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/```\s*$/, "")
      .trim();

    const parsed = JSON.parse(cleaned) as unknown;
    const data = parseAnalysis(parsed);
    const totalTokens = Number(payload.usage?.total_tokens ?? 0);

    const resumeTitle = resumeFileName || "未命名简历";
    const jobTitle =
      jobDescription
        .split(/\r?\n/)
        .map((line) => line.trim())
        .find((line) => line.length > 0)
        ?.slice(0, 100) || "目标岗位";

    let savedAnalysisId: string | null = null;
    const db = getDb();
    const dbClient = await db.connect();

    try {
      await dbClient.query("begin");

      const resumeResult = await dbClient.query(
        `insert into public.resumes (user_id, title, extracted_text, char_count)
         values ($1, $2, $3, $4)
         returning id`,
        [user.id, resumeTitle, resumeText, resumeText.length],
      );

      const jobResult = await dbClient.query(
        `insert into public.jobs (user_id, title, description_text)
         values ($1, $2, $3)
         returning id`,
        [user.id, jobTitle, jobDescription],
      );

      const analysisResult = await dbClient.query(
        `insert into public.analyses
           (user_id, resume_id, job_id, match_score, result, total_tokens, status)
         values ($1, $2, $3, $4, $5, $6, 'success')
         returning id`,
        [
          user.id,
          resumeResult.rows[0].id,
          jobResult.rows[0].id,
          data.matchScore,
          JSON.stringify(data),
          totalTokens,
        ],
      );

      await dbClient.query(
        `insert into public.usage_events
           (user_id, analysis_id, event_type, tokens_used)
         values ($1, $2, 'analysis', $3)`,
        [user.id, analysisResult.rows[0].id, totalTokens],
      );

      await dbClient.query("commit");
      savedAnalysisId = String(analysisResult.rows[0].id);
    } catch {
      await dbClient.query("rollback");
      return errorResponse(
        "DB_ERROR",
        "分析已完成，但保存历史记录失败，请稍后重试。",
      );
    } finally {
      dbClient.release();
    }

    return NextResponse.json({
      ok: true,
      data,
      analysisId: savedAnalysisId,
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      return errorResponse("TIMEOUT", "分析超时，请稍后重试。", 504);
    }
    if (error instanceof SyntaxError) {
      return errorResponse("PARSE_ERROR", "AI 返回的内容解析失败，请重试一次。");
    }
    return errorResponse("REQUEST_FAILED", "分析失败，请检查网络后重试。");
  }
}
