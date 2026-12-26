"use client";

import { useEffect, useState, type CSSProperties, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { THEMES, normalizeThemeConfig } from "@/lib/resume-pages/themes";
import type {
  ResumePageRecord,
  ThemeKey,
} from "@/lib/resume-pages/types";

const MAX_FILE_SIZE = 10 * 1024 * 1024;

interface AnalysisOption {
  id: string;
  created_at: string;
  resumes: { title: string } | null;
  jobs: { title: string; company: string | null } | null;
}

interface ApiSuccess<T> {
  ok: true;
  data: T;
}

interface ApiFailure {
  ok: false;
  error: { code: string; message: string };
}

async function extractPdfText(file: File): Promise<string> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  const data = new Uint8Array(await file.arrayBuffer());
  const document = await pdfjs.getDocument({ data }).promise;
  let text = "";
  for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
    const page = await document.getPage(pageNumber);
    const textContent = await page.getTextContent();
    for (const item of textContent.items) {
      if ("str" in item) text += `${item.str} `;
    }
    text += "\n";
  }
  return text.trim();
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

export default function NewResumePageClient({
  initialAnalysisId,
}: {
  initialAnalysisId?: string;
}) {
  const router = useRouter();
  const [sourceKind, setSourceKind] = useState<"pdf" | "analysis">(
    initialAnalysisId ? "analysis" : "pdf",
  );
  const [history, setHistory] = useState<AnalysisOption[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [selectedAnalysis, setSelectedAnalysis] = useState<string>(
    initialAnalysisId ?? "",
  );
  const [fileName, setFileName] = useState("");
  const [resumeText, setResumeText] = useState("");
  const [extracting, setExtracting] = useState(false);
  const [targetRole, setTargetRole] = useState("");
  const [themeKey, setThemeKey] = useState<ThemeKey>("clean-pro");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const supabase = createClient();
    async function load() {
      setHistoryLoading(true);
      const { data, error: queryError } = await supabase
        .from("analyses")
        .select("id, created_at, resumes(title), jobs(title, company)")
        .order("created_at", { ascending: false })
        .limit(30);
      if (!active) return;
      if (queryError) {
        setHistoryError("历史记录加载失败，你仍然可以直接上传 PDF。");
      } else {
        let records = (data ?? []) as unknown as AnalysisOption[];
        if (
          initialAnalysisId &&
          !records.some((record) => record.id === initialAnalysisId)
        ) {
          const { data: selected } = await supabase
            .from("analyses")
            .select("id, created_at, resumes(title), jobs(title, company)")
            .eq("id", initialAnalysisId)
            .maybeSingle();
          if (selected) {
            records = [selected as unknown as AnalysisOption, ...records];
          }
        }
        setHistory(records);
        if (!initialAnalysisId && records[0]) {
          setSelectedAnalysis(records[0].id);
        }
      }
      setHistoryLoading(false);
    }
    void load();
    return () => {
      active = false;
    };
  }, [initialAnalysisId]);

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError(null);
    setResumeText("");
    setFileName("");
    if (
      file.type !== "application/pdf" &&
      !file.name.toLowerCase().endsWith(".pdf")
    ) {
      setError("请上传 PDF 格式的简历。");
      event.target.value = "";
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      setError("简历文件不能超过 10MB。");
      event.target.value = "";
      return;
    }
    setFileName(file.name);
    setExtracting(true);
    try {
      const text = await extractPdfText(file);
      if (!text) {
        setError("这份 PDF 没有可读取的文字，请换一份文本型 PDF。");
      } else {
        setResumeText(text);
      }
    } catch {
      setError("简历文字提取失败，请换一个文件重试。");
      setFileName("");
    } finally {
      setExtracting(false);
    }
  }

  async function handleCreate() {
    setError(null);
    if (sourceKind === "pdf" && resumeText.length < 40) {
      setError("请先上传并成功读取 PDF 简历。");
      return;
    }
    if (sourceKind === "analysis" && !selectedAnalysis) {
      setError("请选择一条分析记录。");
      return;
    }
    setBusy(true);
    setProgress(8);
    const themeConfig = normalizeThemeConfig(themeKey, {});
    try {
      const createResponse = await fetch("/api/resume-pages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceKind,
          analysisId:
            sourceKind === "analysis" ? selectedAnalysis : undefined,
          resumeText: sourceKind === "pdf" ? resumeText : undefined,
          fileName: sourceKind === "pdf" ? fileName : undefined,
          targetRole,
          themeKey,
          themeConfig,
        }),
      });
      const createPayload = (await createResponse.json()) as
        | ApiSuccess<{ page: ResumePageRecord }>
        | ApiFailure;
      if (!createResponse.ok || !createPayload.ok) {
        if (createResponse.status === 401) {
          router.replace("/login?next=/studio/resume-pages/new");
          return;
        }
        setError(
          createPayload.ok
            ? "创建草稿失败，请稍后重试。"
            : createPayload.error.message,
        );
        return;
      }
      const pageId = createPayload.data.page.id;
      const editPath = `/studio/resume-pages/${pageId}/edit`;
      setProgress(20);
      const progressTimer = window.setInterval(() => {
        setProgress((current) => Math.min(current + 3, 91));
      }, 900);
      let authExpired = false;
      try {
        const generateResponse = await fetch(
          `/api/resume-pages/${pageId}/generate`,
          { method: "POST" },
        );
        if (generateResponse.status === 401) {
          authExpired = true;
          router.replace(
            `/login?next=${encodeURIComponent(editPath)}`,
          );
          return;
        }
        setProgress(100);
      } catch {
        // 草稿已经创建；即使生成请求断线，也进入编辑器查看真实状态并重试。
      } finally {
        window.clearInterval(progressTimer);
      }
      if (!authExpired) router.push(editPath);
    } catch {
      setError("网络异常，草稿是否已创建无法确认，请刷新页面后重试。");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="studio-page new-page">
      <header className="studio-page-head">
        <div>
          <p className="studio-kicker">新建个人主页</p>
          <h1>先让 AI 读懂你，再决定成为什么样的人。</h1>
          <p>
            选择一份 PDF 或已有分析。生成的是可编辑的个人求职主页，不是 PDF
            的网页复制。
          </p>
        </div>
        <span className="studio-step-mark">创建 · 01</span>
      </header>

      <div className="new-layout">
        <section className="new-source-panel">
          <div className="studio-section-heading">
            <span>内容从哪里来</span>
            <h2>选择一份最有代表性的材料</h2>
          </div>
          <div className="source-tabs" role="tablist" aria-label="内容来源">
            <button
              type="button"
              role="tab"
              aria-selected={sourceKind === "pdf"}
              className={sourceKind === "pdf" ? "is-active" : ""}
              onClick={() => {
                setSourceKind("pdf");
                setError(null);
              }}
            >
              <strong>上传 PDF 简历</strong>
              <span>在本机提取文字，不保存原始文件</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={sourceKind === "analysis"}
              className={sourceKind === "analysis" ? "is-active" : ""}
              onClick={() => {
                setSourceKind("analysis");
                setError(null);
              }}
            >
              <strong>使用分析历史</strong>
              <span>复用简历、岗位方向和已有洞察</span>
            </button>
          </div>

          {sourceKind === "pdf" ? (
            <div className="new-upload-area">
              <label className={`new-upload-zone ${resumeText ? "has-file" : ""}`}>
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={handleFile}
                  disabled={busy || extracting}
                />
                {resumeText ? (
                  <>
                    <span className="new-upload-check" aria-hidden="true">
                      ✓
                    </span>
                    <strong>{fileName}</strong>
                    <small>
                      已读取 {resumeText.length.toLocaleString("zh-CN")} 个字符 ·
                      点击可更换
                    </small>
                  </>
                ) : (
                  <>
                    <span className="new-upload-plus" aria-hidden="true">
                      +
                    </span>
                    <strong>{extracting ? "正在读取简历…" : "选择 PDF 简历"}</strong>
                    <small>支持文本型 PDF，单个文件不超过 10MB</small>
                  </>
                )}
              </label>
              {resumeText ? (
                <details className="new-resume-peek">
                  <summary>查看提取结果</summary>
                  <p>{resumeText.slice(0, 1800)}</p>
                </details>
              ) : null}
            </div>
          ) : (
            <div className="new-history-picker">
              {historyLoading ? (
                <div className="studio-inline-state">正在读取分析历史…</div>
              ) : historyError ? (
                <div className="studio-inline-state is-error">{historyError}</div>
              ) : history.length === 0 ? (
                <div className="studio-inline-state">
                  还没有分析记录。可以先上传 PDF，或前往“求职分析”完成一次诊断。
                </div>
              ) : (
                history.map((record) => (
                  <label
                    className={`history-choice ${
                      selectedAnalysis === record.id ? "is-selected" : ""
                    }`}
                    key={record.id}
                  >
                    <input
                      type="radio"
                      name="analysis"
                      value={record.id}
                      checked={selectedAnalysis === record.id}
                      onChange={() => setSelectedAnalysis(record.id)}
                    />
                    <span>
                      <strong>
                        {record.jobs?.title || "目标岗位分析"}
                      </strong>
                      <small>
                        {record.resumes?.title || "未命名简历"}
                        {record.jobs?.company ? ` · ${record.jobs.company}` : ""}
                      </small>
                    </span>
                    <time>{formatDate(record.created_at)}</time>
                  </label>
                ))
              )}
            </div>
          )}

          <label className="studio-field new-role-field">
            <span>期望方向（可选）</span>
            <input
              type="text"
              value={targetRole}
              onChange={(event) => setTargetRole(event.target.value)}
              placeholder="例如：高级前端工程师、AI 产品经理"
              maxLength={80}
              disabled={busy}
            />
            <small>它会帮助 AI 决定把哪些经历放到最前面。</small>
          </label>
        </section>

        <aside className="new-theme-panel">
          <div className="studio-section-heading">
            <span>第一套视觉语言</span>
            <h2>选一个接近你的主题</h2>
            <p>进入编辑器后可以随时切换，内容不会丢失。</p>
          </div>
          <div className="new-theme-grid">
            {THEMES.map((theme) => (
              <button
                type="button"
                key={theme.key}
                className={`theme-choice theme-choice-${theme.key} ${
                  themeKey === theme.key ? "is-selected" : ""
                }`}
                style={
                  { "--choice-accent": theme.defaultAccent } as CSSProperties
                }
                onClick={() => setThemeKey(theme.key)}
                aria-pressed={themeKey === theme.key}
              >
                <span className="theme-choice-art" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
                <span className="theme-choice-copy">
                  <strong>{theme.name}</strong>
                  <small>{theme.audience}</small>
                </span>
              </button>
            ))}
          </div>
          <p className="new-theme-note">{THEMES.find((item) => item.key === themeKey)?.description}</p>
        </aside>
      </div>

      {error ? (
        <div className="studio-alert is-error" role="alert">
          {error}
        </div>
      ) : null}

      <div className="new-create-bar">
        <div>
          <strong>AI 会先搭好完整初稿</strong>
          <span>不会编造事实；缺失信息会留给你在编辑器补充。</span>
        </div>
        <button
          type="button"
          className="studio-primary-btn"
          onClick={handleCreate}
          disabled={busy || extracting}
        >
          {busy ? `正在组织你的主页 ${progress}%` : "生成我的主页"}
        </button>
      </div>
      {busy ? (
        <div className="new-progress" role="status" aria-live="polite">
          <span style={{ width: `${progress}%` }} />
        </div>
      ) : null}
    </main>
  );
}
