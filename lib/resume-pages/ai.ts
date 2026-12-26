import {
  normalizeResumeContent,
  type ResumePageContent,
} from "@/lib/resume-pages/types";
import type { GenerationContext } from "@/lib/resume-pages/repository";

const DEEPSEEK_URL = "https://api.deepseek.com/chat/completions";
const DEEPSEEK_MODEL = process.env.DEEPSEEK_MODEL || "deepseek-chat";

export class ResumeGenerationError extends Error {
  code: string;
  status: number;

  constructor(code: string, message: string, status = 500) {
    super(message);
    this.name = "ResumeGenerationError";
    this.code = code;
    this.status = status;
  }
}

function analysisContext(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const record = value as Record<string, unknown>;
  return {
    matchSummary:
      typeof record.matchSummary === "string" ? record.matchSummary : "",
    strengths: Array.isArray(record.strengths)
      ? record.strengths.filter((item) => typeof item === "string").slice(0, 8)
      : [],
    optimizationSuggestions: Array.isArray(record.optimizationSuggestions)
      ? record.optimizationSuggestions
          .filter((item) => typeof item === "string")
          .slice(0, 8)
      : [],
  };
}

function buildPrompt(context: GenerationContext) {
  const analysis = analysisContext(context.analysisResult);
  return [
    "你是一名资深个人品牌与招聘体验设计师。请把候选人的普通履历重构为一个有个人定位的在线求职主页内容初稿。",
    "",
    "写作原则：",
    "1. 只使用输入中明确出现的事实，绝不编造公司、职位、项目、学历、联系方式、数字或业务成果。",
    "2. 输入没有提供的字段返回空字符串或空数组，不要用占位符或泛泛标语填充。",
    "3. 把职责改写成‘能够解决什么问题 + 用什么能力 + 产生什么结果’的简洁表达。",
    "4. 优势必须附带来自履历的证据，避免‘学习能力强’‘认真负责’等空话。",
    "5. 项目经历优先选择最近、最有代表性、能体现岗位方向的项目。",
    "6. 这是个人主页，不是简历表格；headline 要有明确职业定位，subheadline 要说明你为谁解决什么问题。",
    "7. 联系方式只能从输入中提取，isPublic 一律返回 false，由用户发布前主动选择公开项。",
    "8. 所有内容使用简体中文；技术名词保留常用英文。",
    "",
    "只返回一个合法 JSON 对象，不要 Markdown，不要解释。结构必须为：",
    JSON.stringify({
      basics: {
        fullName: "",
        headline: "",
        subheadline: "",
        location: "",
        status: "开放机会 / 可联系 等，未提及则为空",
      },
      actions: {
        primaryLabel: "联系我",
        primaryUrl: "mailto:邮箱或空字符串",
        secondaryLabel: "查看项目",
        secondaryUrl: "https://...或空字符串",
      },
      about: "两到三段个人简介，每段用换行分隔",
      highlights: [
        {
          id: "highlight-1",
          label: "指标名称",
          value: "指标值",
          detail: "一句事实说明",
        },
      ],
      strengths: [
        {
          id: "strength-1",
          title: "核心优势",
          description: "这项优势如何帮助团队",
          evidence: "来自哪段经历或项目",
        },
      ],
      projects: [
        {
          id: "project-1",
          name: "项目名",
          role: "担任角色",
          summary: "项目背景、行动和结果",
          highlights: ["可核验的亮点"],
          tech: ["技术或方法"],
          link: "https://...或空字符串",
        },
      ],
      experiences: [
        {
          id: "experience-1",
          company: "公司名",
          role: "职位",
          period: "2022.03 - 至今",
          location: "城市或空",
          summary: "职责范围与业务背景",
          achievements: ["具体成果"],
        },
      ],
      skills: [
        {
          id: "skill-1",
          category: "技能类别",
          items: ["技能"],
        },
      ],
      education: [
        {
          id: "education-1",
          school: "学校",
          degree: "学历与专业",
          period: "时间",
          details: "补充信息或空",
        },
      ],
      contacts: [
        {
          id: "contact-1",
          kind: "email | phone | wechat | website | github | linkedin | other",
          label: "邮箱",
          value: "真实值",
          href: "mailto:... / https://... / tel:... 或空",
          isPublic: false,
        },
      ],
      layout: {
        sectionOrder: [
          "highlights",
          "strengths",
          "projects",
          "experiences",
          "skills",
          "education",
          "contact",
        ],
        hiddenSections: [],
      },
    }),
    "",
    context.jobTitle
      ? `目标方向：${context.jobTitle}`
      : "目标方向：请根据履历判断最合适的职业定位，不确定时保持概括。",
    context.jobTitle
      ? `岗位描述（只用于判断重点，不要把整段招聘要求写进主页）：\n${context.jobDescription.slice(0, 5000)}`
      : "",
    Object.keys(analysis).length > 0
      ? `已有分析中的可用事实（只提取优势与改写建议，禁止公开匹配分数、能力差距或面试题）：\n${JSON.stringify(analysis)}`
      : "",
    `简历标题：${context.resumeTitle}`,
    `简历提取文本：\n${context.resumeText.slice(0, 50000)}`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

function cleanJsonResponse(content: string): string {
  return content
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```\s*$/, "")
    .trim();
}

export async function generateResumePageContent(
  context: GenerationContext,
): Promise<{ content: ResumePageContent; totalTokens: number }> {
  const apiKey = process.env.DEEPSEEK_API_KEY;
  if (!apiKey) {
    throw new ResumeGenerationError(
      "MISSING_API_KEY",
      "服务端尚未配置 DeepSeek API Key。",
      500,
    );
  }
  if (!context.resumeText.trim()) {
    throw new ResumeGenerationError(
      "EMPTY_SOURCE",
      "没有读取到可用于生成的简历文字。",
      400,
    );
  }

  let upstream: Response;
  try {
    upstream = await fetch(DEEPSEEK_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: DEEPSEEK_MODEL,
        messages: [
          {
            role: "system",
            content:
              "你只输出合法 JSON 对象。保留事实，不编造，不使用 Markdown。",
          },
          { role: "user", content: buildPrompt(context) },
        ],
        response_format: { type: "json_object" },
        temperature: 0.45,
      }),
      signal: AbortSignal.timeout(60_000),
    });
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      throw new ResumeGenerationError(
        "TIMEOUT",
        "AI 生成超时，请稍后重试。",
        504,
      );
    }
    throw new ResumeGenerationError(
      "NETWORK_ERROR",
      "无法连接 AI 服务，请稍后重试。",
      502,
    );
  }

  if (!upstream.ok) {
    throw new ResumeGenerationError(
      "UPSTREAM_ERROR",
      "AI 服务暂时不可用，请稍后重试。",
      upstream.status >= 500 ? 502 : 500,
    );
  }

  let payload: {
    choices?: Array<{ message?: { content?: unknown } }>;
    usage?: { total_tokens?: number };
  };
  try {
    payload = (await upstream.json()) as typeof payload;
  } catch {
    throw new ResumeGenerationError(
      "INVALID_RESPONSE",
      "AI 返回了无法读取的内容，请重试。",
      502,
    );
  }
  const rawContent = payload.choices?.[0]?.message?.content;
  if (typeof rawContent !== "string" || !rawContent.trim()) {
    throw new ResumeGenerationError(
      "EMPTY_RESULT",
      "AI 没有返回主页内容，请重试一次。",
      502,
    );
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleanJsonResponse(rawContent));
  } catch {
    throw new ResumeGenerationError(
      "PARSE_ERROR",
      "AI 返回的结构不完整，请重新生成一次。",
      502,
    );
  }
  const content = normalizeResumeContent(parsed);
  // AI 只负责整理事实。联系方式与行动链接必须由用户主动公开和设置。
  content.contacts = content.contacts.map((contact) => ({
    ...contact,
    isPublic: false,
  }));
  content.actions = {
    ...content.actions,
    primaryUrl: "",
    secondaryUrl: "",
  };
  if (!content.basics.fullName && !content.basics.headline) {
    throw new ResumeGenerationError(
      "INCOMPLETE_RESULT",
      "AI 没有识别出有效的个人信息，请重试或补充简历文本。",
      502,
    );
  }
  return {
    content,
    totalTokens: Number(payload.usage?.total_tokens ?? 0),
  };
}
