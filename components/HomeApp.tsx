"use client";

import { useState, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { AnalysisResult, AnalyzeResponse } from "@/lib/types";
import { createClient } from "@/lib/supabase/client";
import { clearAllLocalDrafts } from "@/lib/resume-pages/local-draft";
import AnalysisResultView from "@/components/AnalysisResultView";
import HistoryPanel from "@/components/HistoryPanel";

const MAX_FILE_SIZE = 10 * 1024 * 1024;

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
      if ("str" in item) {
        text += `${item.str} `;
      }
    }
    text += "\n";
  }

  return text.trim();
}

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // 继续尝试降级方案
  }

  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const success = document.execCommand("copy");
    document.body.removeChild(textarea);
    return success;
  } catch {
    return false;
  }
}

function CopyButton({
  text,
  label = "复制内容",
}: {
  text: string;
  label?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    const success = await copyToClipboard(text);
    if (success) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    }
  }

  return (
    <button type="button" className="copy-btn" onClick={handleCopy}>
      {copied ? "已复制" : label}
    </button>
  );
}

function MatchPanel({ result }: { result: AnalysisResult }) {
  return (
    <section className="result-panel" aria-labelledby="match-heading">
      <h2 className="panel-heading" id="match-heading">
        岗位匹配度分析
      </h2>
      <div className="match-grid">
        <div
          className="score-stamp"
          aria-label={`匹配度 ${result.matchScore} 分`}
        >
          <div>
            <div className="score-number">{result.matchScore}</div>
            <div className="score-label">匹配度</div>
          </div>
        </div>
        <p className="match-summary">{result.matchSummary}</p>
      </div>

      <div className="compare-grid">
        <div className="compare-block strengths">
          <h3>你的优势</h3>
          <ul>
            {result.strengths.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
        <div className="compare-block">
          <h3>待补差距</h3>
          <ul>
            {result.gaps.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

function SuggestionsPanel({ items }: { items: string[] }) {
  const text = items.join("\n");

  return (
    <section className="result-panel" aria-labelledby="suggestion-heading">
      <h2 className="panel-heading" id="suggestion-heading">
        简历优化建议
        <CopyButton text={text} />
      </h2>
      <ul className="suggestion-list">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </section>
  );
}

function CoverLetterPanel({ coverLetter }: { coverLetter: string }) {
  return (
    <section className="result-panel" aria-labelledby="letter-heading">
      <h2 className="panel-heading" id="letter-heading">
        求职信
        <CopyButton text={coverLetter} />
      </h2>
      <p className="cover-letter">{coverLetter}</p>
    </section>
  );
}

function InterviewPanel({ result }: { result: AnalysisResult }) {
  const text = result.interviewQuestions
    .map((item) => `${item.question}\n${item.referenceAnswer}`)
    .join("\n\n");

  return (
    <section className="result-panel" aria-labelledby="interview-heading">
      <h2 className="panel-heading" id="interview-heading">
        面试问题与参考回答
        <CopyButton text={text} />
      </h2>
      {result.interviewQuestions.map((item, index) => (
        <details className="qa-item" key={`${item.question}-${index}`}>
          <summary>
            {index + 1}. {item.question}
          </summary>
          <p className="qa-answer">{item.referenceAnswer || "暂无参考回答。"}</p>
        </details>
      ))}
    </section>
  );
}

export default function HomeApp({ userEmail }: { userEmail: string }) {
  const router = useRouter();
  const [resumeText, setResumeText] = useState("");
  const [resumeFileName, setResumeFileName] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [isExtracting, setIsExtracting] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState(0);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [analysisId, setAnalysisId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"analyze" | "history">("analyze");

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setResult(null);
    setNotice(null);
    setError(null);

    const isPdf =
      file.type === "application/pdf" ||
      file.name.toLowerCase().endsWith(".pdf");

    if (!isPdf) {
      setError("请上传 PDF 格式的简历。");
      event.target.value = "";
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setError("简历文件不能超过 10MB。");
      event.target.value = "";
      return;
    }

    setResumeFileName(file.name);
    setIsExtracting(true);

    try {
      const text = await extractPdfText(file);
      if (!text) {
        setResumeText("");
        setError("没能从这份 PDF 中读到文字，请换一份文本型 PDF 再试。");
      } else {
        setResumeText(text);
        setNotice(`已读取简历，共 ${text.length} 个字符。`);
      }
    } catch {
      setResumeText("");
      setError("简历读取失败，请换一个 PDF 文件重试。");
    } finally {
      setIsExtracting(false);
    }
  }

  async function handleAnalyze() {
    if (!resumeText.trim() || !jobDescription.trim()) {
      setError("请先上传简历并粘贴目标岗位描述。");
      return;
    }

    setIsAnalyzing(true);
    setAnalysisProgress(0);
    setError(null);
    setNotice(null);
    setResult(null);
    setAnalysisId(null);

    let progressTimer: number | null = null;
    progressTimer = window.setInterval(() => {
      setAnalysisProgress((current) => Math.min(current + 4, 90));
    }, 400);

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resumeText, jobDescription, resumeFileName }),
      });
      const payload = (await response.json()) as AnalyzeResponse;

      if (response.ok && payload.ok) {
        setAnalysisProgress(100);
        setResult(payload.data);
        setAnalysisId(payload.analysisId ?? null);
      } else if (!payload.ok) {
        setError(payload.error.message);
      } else {
        setError("分析失败，请稍后重试。");
      }
    } catch {
      setError("网络异常或分析超时，请稍后重试。");
    } finally {
      if (progressTimer !== null) {
        window.clearInterval(progressTimer);
      }
      setIsAnalyzing(false);
    }
  }

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    await clearAllLocalDrafts();
    router.replace("/login");
  }

  const canAnalyze =
    resumeText.trim().length > 0 &&
    jobDescription.trim().length > 0 &&
    !isExtracting &&
    !isAnalyzing;

  return (
    <main className="page app-shell">
      <header className="masthead">
        <div className="seal-mark" aria-hidden="true">
          AI
        </div>
        <div>
          <h1 className="brand-title">AI 求职助手</h1>
          <p className="brand-sub">求职材料优化工具</p>
        </div>
        <div className="sidebar-note">
          <span>当前空间</span>
          <strong>我的求职工作台</strong>
          <p>简历分析、优化建议与面试准备都集中在这里。</p>
        </div>
        <div className="app-account">
          <span className="account-email">{userEmail}</span>
          <button
            type="button"
            className="auth-secondary-btn"
            onClick={handleLogout}
          >
            退出登录
          </button>
        </div>
      </header>

      <section className="content-shell">
        <div className="page-tabs" role="tablist" aria-label="功能页签">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "analyze"}
            className={`page-tab ${activeTab === "analyze" ? "active" : ""}`}
            onClick={() => setActiveTab("analyze")}
          >
            开始分析
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "history"}
            className={`page-tab ${activeTab === "history" ? "active" : ""}`}
            onClick={() => setActiveTab("history")}
          >
            历史记录
          </button>
          <Link
            href="/studio/resume-pages"
            className="page-tab"
          >
            在线简历页
          </Link>
        </div>

        {activeTab === "analyze" ? (
          <>
            <section className="hero">
              <h2 className="hero-title">让每一次投递，都更接近面试</h2>
              <p className="hero-sub">
                上传简历，粘贴岗位描述，AI
                为你生成匹配度、优化建议、求职信与面试准备。
              </p>
            </section>

            <div className="workspace">
              <section className="form-panel" aria-label="求职分析输入">
                <div className="form-grid">
                  <div>
                    <label className="field-label" htmlFor="resume-upload">
                      简历 PDF
                    </label>
                    <div
                      className={`upload-zone ${resumeFileName ? "has-file" : ""}`}
                    >
                      <input
                        id="resume-upload"
                        type="file"
                        accept="application/pdf,.pdf"
                        onChange={handleFileChange}
                        aria-describedby="upload-hint"
                      />
                      {resumeFileName ? (
                        <div className="file-chip">
                          <strong>{resumeFileName}</strong>
                          <span>
                            {isExtracting
                              ? "正在读取文字…"
                              : `已提取 ${resumeText.length} 个字符`}
                          </span>
                        </div>
                      ) : (
                        <div className="upload-hint" id="upload-hint">
                          <strong>点击选择简历文件</strong>
                          支持 PDF，单个文件不超过 10MB
                        </div>
                      )}
                    </div>
                  </div>

                  <div>
                    {resumeText ? (
                      <div className="resume-preview">
                        <div className="resume-preview-head">
                          简历提取结果 · {resumeText.length} 字
                        </div>
                        <p className="resume-preview-text">{resumeText}</p>
                      </div>
                    ) : null}
                    <label className="field-label" htmlFor="job-description">
                      目标岗位描述
                    </label>
                    <textarea
                      id="job-description"
                      className="textarea"
                      value={jobDescription}
                      onChange={(event) => setJobDescription(event.target.value)}
                      placeholder="把招聘信息里的岗位职责和任职要求粘贴到这里…"
                    />
                    <div className="char-count">{jobDescription.length} 字</div>
                  </div>
                </div>

                <div className="form-actions">
                  <button
                    type="button"
                    className="primary-btn"
                    onClick={handleAnalyze}
                    disabled={!canAnalyze}
                  >
                    {isAnalyzing ? "正在分析…" : "开始分析"}
                  </button>
                  {notice ? <span className="notice">{notice}</span> : null}
                </div>
              </section>

              {error ? (
                <div className="error-banner" role="alert">
                  {error}
                </div>
              ) : null}

              {isAnalyzing ? (
                <div className="progress-panel" role="status" aria-live="polite">
                  <div className="progress-copy">
                    <span>正在分析你的求职材料…</span>
                    <span>{analysisProgress}%</span>
                  </div>
                  <div className="progress-track" aria-hidden="true">
                    <div
                      className="progress-fill"
                      style={{ width: `${analysisProgress}%` }}
                    />
                  </div>
                </div>
              ) : result ? (
                <>
                  {analysisId ? (
                    <div className="online-page-entry">
                      <div>
                        <span>下一步</span>
                        <strong>把这次分析变成可分享的个人求职主页</strong>
                        <p>
                          AI 会复用简历和岗位方向，生成一个可编辑、可换主题的在线页面。
                        </p>
                      </div>
                      <Link
                        href={`/studio/resume-pages/new?analysisId=${analysisId}`}
                        className="studio-primary-btn"
                      >
                        生成在线简历页
                      </Link>
                    </div>
                  ) : null}
                  <AnalysisResultView result={result} />
                </>
              ) : (
                <div className="empty-hint">
                  完成输入后点击“开始分析”，四项结果会显示在这里。
                </div>
              )}
            </div>
          </>
        ) : (
          <HistoryPanel />
        )}
      </section>
    </main>
  );
}
