import type { ThemeConfig, ThemeKey } from "@/lib/resume-pages/types";

export interface ThemeDefinition {
  key: ThemeKey;
  name: string;
  label: string;
  description: string;
  audience: string;
  accents: Array<{ value: string; name: string }>;
  defaultAccent: string;
}

export const THEMES: ThemeDefinition[] = [
  {
    key: "clean-pro",
    name: "清爽专业",
    label: "清晰、有依据，像一份会呼吸的个人简报",
    description: "以信息层级和留白建立可信度，适合让招聘方快速看懂你的价值。",
    audience: "通用求职 · 应届生 · 传统行业",
    accents: [
      { value: "#176B5B", name: "松石绿" },
      { value: "#2457A6", name: "档案蓝" },
      { value: "#A4472D", name: "朱砂橙" },
    ],
    defaultAccent: "#176B5B",
  },
  {
    key: "product-home",
    name: "产品主页风",
    label: "先讲清价值，再给出成果证据",
    description: "大标题、成果指标与案例叙事，把个人能力组织成一次清晰的产品介绍。",
    audience: "产品 · 运营 · 增长 · 市场",
    accents: [
      { value: "#2855F5", name: "电光蓝" },
      { value: "#E14A2B", name: "信号橙" },
      { value: "#167A68", name: "增长绿" },
    ],
    defaultAccent: "#2855F5",
  },
  {
    key: "creative-portfolio",
    name: "创意作品集风",
    label: "让观点和作品先于履历被看见",
    description: "非对称版面、编辑感大字与鲜明色块，适合展示个人风格和代表项目。",
    audience: "设计 · 内容 · 品牌 · 创意技术",
    accents: [
      { value: "#FF5738", name: "珊瑚红" },
      { value: "#365DF0", name: "油墨蓝" },
      { value: "#9C3DDB", name: "葡萄紫" },
    ],
    defaultAccent: "#FF5738",
  },
  {
    key: "enterprise-tech",
    name: "企业科技风",
    label: "用结构化证据呈现技术判断力",
    description: "深色蓝图、能力矩阵和清晰的案例档案，突出技术深度与交付可靠性。",
    audience: "开发 · 数据 · 算法 · 安全",
    accents: [
      { value: "#5AD7C8", name: "信号青" },
      { value: "#F0BD62", name: "仪表金" },
      { value: "#7FA8FF", name: "系统蓝" },
    ],
    defaultAccent: "#5AD7C8",
  },
];

export function isThemeKey(value: unknown): value is ThemeKey {
  return THEMES.some((theme) => theme.key === value);
}

export function getTheme(themeKey: ThemeKey): ThemeDefinition {
  return THEMES.find((theme) => theme.key === themeKey) ?? THEMES[0];
}

export function normalizeThemeConfig(
  themeKey: ThemeKey,
  input: unknown,
): ThemeConfig {
  const theme = getTheme(themeKey);
  const raw =
    input && typeof input === "object" && !Array.isArray(input)
      ? (input as Record<string, unknown>)
      : {};
  const accent =
    typeof raw.accent === "string" &&
    theme.accents.some((option) => option.value === raw.accent)
      ? raw.accent
      : theme.defaultAccent;

  return {
    accent,
    density: raw.density === "compact" ? "compact" : "comfortable",
  };
}

export function getThemeStyle(
  config: ThemeConfig,
): Record<string, string> {
  return {
    "--rp-accent": config.accent,
    "--rp-density": config.density === "compact" ? "0.86" : "1",
  };
}
