"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import EditorInspector, {
  type EditorSectionKey,
} from "@/components/resume-pages/EditorInspector";
import PublishDialog from "@/components/resume-pages/PublishDialog";
import ResumePageView from "@/components/resume-pages/ResumePageView";
import SessionRecoveryModal from "@/components/resume-pages/SessionRecoveryModal";
import {
  clearLocalDraft,
  loadLocalDraft,
  saveLocalDraft,
  type LocalDraftRecord,
} from "@/lib/resume-pages/local-draft";
import {
  THEMES,
  getTheme,
  normalizeThemeConfig,
} from "@/lib/resume-pages/themes";
import type {
  ResumePageDraft,
  ResumePageRecord,
  ThemeKey,
} from "@/lib/resume-pages/types";

type SaveStatus = "saved" | "dirty" | "saving" | "error" | "auth";

interface PageApiSuccess {
  ok: true;
  data: { page: ResumePageRecord };
}

interface PageApiFailure {
  ok: false;
  error: { code: string; message: string };
}

const CONTENT_SECTIONS: Array<{
  key: EditorSectionKey;
  label: string;
  hint: string;
}> = [
  { key: "basics", label: "个人定位", hint: "姓名、主张与关于我" },
  { key: "highlights", label: "核心亮点", hint: "经验与关键成果" },
  { key: "strengths", label: "核心优势", hint: "能力与事实依据" },
  { key: "projects", label: "项目经历", hint: "代表作品与案例" },
  { key: "experiences", label: "工作经历", hint: "职责、行动与结果" },
  { key: "skills", label: "技能图谱", hint: "工具、方法与领域" },
  { key: "education", label: "教育背景", hint: "专业训练" },
  { key: "contact", label: "联系方式", hint: "公开范围与行动入口" },
  { key: "layout", label: "页面结构", hint: "模块顺序与显隐" },
  { key: "settings", label: "页面设置", hint: "标题与公开短地址" },
];

function draftFromPage(page: ResumePageRecord): ResumePageDraft {
  return {
    title: page.title,
    slug: page.slug,
    content: page.content,
    themeKey: page.themeKey,
    themeConfig: page.themeConfig,
  };
}

function draftFingerprint(draft: ResumePageDraft) {
  return JSON.stringify(draft);
}

export default function ResumePageEditor({
  initialPage,
  userEmail,
  username,
  isPro,
}: {
  initialPage: ResumePageRecord;
  userEmail: string;
  username: string | null;
  isPro: boolean;
}) {
  const initialDraft = draftFromPage(initialPage);
  const [draft, setDraft] = useState<ResumePageDraft>(initialDraft);
  const [revision, setRevision] = useState(initialPage.revision);
  const [publication, setPublication] = useState(initialPage.publication);
  const [panelMode, setPanelMode] = useState<"content" | "theme">("content");
  const [activeSection, setActiveSection] =
    useState<EditorSectionKey>("basics");
  const [previewMode, setPreviewMode] = useState<"desktop" | "mobile">(
    "desktop",
  );
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("saved");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveConflict, setSaveConflict] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(
    initialPage.generationStatus === "failed"
      ? initialPage.generationError || "上次生成没有完成，可以重新尝试。"
      : null,
  );
  const [generationBusy, setGenerationBusy] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [lockedUsername, setLockedUsername] = useState(username);
  const [localRecovery, setLocalRecovery] =
    useState<LocalDraftRecord | null>(null);

  const draftRef = useRef(initialDraft);
  const revisionRef = useRef(initialPage.revision);
  const sequenceRef = useRef(0);
  const savedSequenceRef = useRef(0);
  const savingRef = useRef(false);
  const saveTimerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    let active = true;
    async function inspectLocalBackup() {
      const record = await loadLocalDraft(initialPage.id);
      if (!active || !record) return;
      const differs =
        draftFingerprint(record.draft) !== draftFingerprint(initialDraft);
      const newerThanServer =
        record.updatedAt > new Date(initialPage.updatedAt).getTime();
      if (differs && newerThanServer) setLocalRecovery(record);
      else await clearLocalDraft(initialPage.id);
    }
    void inspectLocalBackup();
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (sequenceRef.current !== savedSequenceRef.current) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", beforeUnload);
    return () => {
      active = false;
      mountedRef.current = false;
      window.removeEventListener("beforeunload", beforeUnload);
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
    // The backup is intentionally checked only when this page instance mounts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPage.id]);

  function scheduleSave(delay = 900) {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      void saveCurrent();
    }, delay);
  }

  function persistLocalBackup(nextDraft: ResumePageDraft) {
    void saveLocalDraft({
      pageId: initialPage.id,
      draft: nextDraft,
      baseRevision: revisionRef.current,
      updatedAt: Date.now(),
    });
  }

  function applyDraft(updater: (current: ResumePageDraft) => ResumePageDraft) {
    const next = updater(draftRef.current);
    if (next === draftRef.current) return;
    draftRef.current = next;
    setDraft(next);
    sequenceRef.current += 1;
    setSaveStatus("dirty");
    setSaveError(null);
    setSaveConflict(false);
    persistLocalBackup(next);
    scheduleSave();
  }

  async function saveCurrent(): Promise<boolean> {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    if (savingRef.current) return false;
    if (sequenceRef.current === savedSequenceRef.current) return true;

    savingRef.current = true;
    const sequence = sequenceRef.current;
    const snapshot = draftRef.current;
    const baseRevision = revisionRef.current;
    setSaveStatus("saving");
    setSaveError(null);
    try {
      const response = await fetch(`/api/resume-pages/${initialPage.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...snapshot,
          revision: baseRevision,
        }),
      });
      const payload = (await response.json()) as
        | PageApiSuccess
        | PageApiFailure;
      if (response.status === 401) {
        if (mountedRef.current) {
          setAuthOpen(true);
          setSaveStatus("auth");
        }
        return false;
      }
      if (!response.ok || !payload.ok) {
        if (mountedRef.current) {
          setSaveStatus("error");
          setSaveConflict(response.status === 409);
          setSaveError(
            payload.ok
              ? "保存失败，请稍后重试。"
              : payload.error.message,
          );
        }
        return false;
      }

      const page = payload.data.page;
      setSaveConflict(false);
      revisionRef.current = page.revision;
      if (mountedRef.current) {
        setRevision(page.revision);
        setPublication(page.publication);
      }
      savedSequenceRef.current = sequence;
      if (sequenceRef.current === sequence) {
        if (mountedRef.current) setSaveStatus("saved");
        await clearLocalDraft(initialPage.id);
      } else {
        if (mountedRef.current) setSaveStatus("dirty");
        persistLocalBackup(draftRef.current);
        scheduleSave(120);
      }
      return true;
    } catch {
      if (mountedRef.current) {
        setSaveStatus("error");
        setSaveError("网络异常，当前内容已备份在本机，可稍后重试。");
      }
      return false;
    } finally {
      savingRef.current = false;
    }
  }

  async function openPublish() {
    const saved = await saveCurrent();
    if (saved) setPublishOpen(true);
  }

  async function saveForPublish(): Promise<number | null> {
    let waitCount = 0;
    while (savingRef.current && waitCount < 100) {
      await new Promise((resolve) => window.setTimeout(resolve, 80));
      waitCount += 1;
    }
    const saved = await saveCurrent();
    return saved ? revisionRef.current : null;
  }

  async function regenerate() {
    const confirmed = window.confirm(
      "重新生成会替换当前编辑器中的内容。已保存内容不会进入版本历史，确定继续吗？",
    );
    if (!confirmed || generationBusy || savingRef.current) return;
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    setGenerationBusy(true);
    setGenerationError(null);
    try {
      const response = await fetch(
        `/api/resume-pages/${initialPage.id}/generate`,
        { method: "POST" },
      );
      const payload = (await response.json()) as
        | PageApiSuccess
        | PageApiFailure;
      if (response.status === 401) {
        setAuthOpen(true);
        return;
      }
      if (!response.ok || !payload.ok) {
        setGenerationError(
          payload.ok ? "重新生成失败。" : payload.error.message,
        );
        return;
      }
      const page = payload.data.page;
      const next = draftFromPage(page);
      draftRef.current = next;
      setDraft(next);
      revisionRef.current = page.revision;
      setRevision(page.revision);
      setPublication(page.publication);
      sequenceRef.current += 1;
      savedSequenceRef.current = sequenceRef.current;
      setSaveStatus("saved");
      setSaveConflict(false);
      await clearLocalDraft(initialPage.id);
    } catch {
      setGenerationError("网络异常，未能重新生成，请稍后重试。");
    } finally {
      setGenerationBusy(false);
    }
  }

  function restoreLocal() {
    if (!localRecovery) return;
    const next = localRecovery.draft;
    draftRef.current = next;
    setDraft(next);
    setLocalRecovery(null);
    sequenceRef.current += 1;
    setSaveStatus("dirty");
    scheduleSave(0);
  }

  async function discardLocal() {
    setLocalRecovery(null);
    await clearLocalDraft(initialPage.id);
  }

  function downloadLocalCopy() {
    const blob = new Blob([JSON.stringify(draftRef.current, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${draftRef.current.slug || "resume-page"}-local.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  const theme = getTheme(draft.themeKey);
  const isPublished = Boolean(publication);
  const hasUnpublishedChanges = Boolean(
    publication && publication.sourceRevision !== revision,
  );
  const statusCopy =
    saveStatus === "saved"
      ? "已保存"
      : saveStatus === "dirty"
        ? "等待保存"
        : saveStatus === "saving"
          ? "保存中…"
          : saveStatus === "auth"
            ? "需要重新登录"
            : "保存失败";

  return (
    <main className="editor-page">
      <header className="editor-topbar">
        <div className="editor-title-block">
          <Link href="/studio/resume-pages" className="editor-back">
            ← 全部主页
          </Link>
          <div>
            <h1>{draft.title}</h1>
            <span
              className={`editor-save-state is-${saveStatus}`}
              title={saveError ?? undefined}
            >
              <i aria-hidden="true" />
              {statusCopy}
              {hasUnpublishedChanges ? " · 有未发布修改" : ""}
            </span>
          </div>
        </div>
        <div className="editor-top-actions">
          {saveStatus === "error" ? (
            <button
              type="button"
              className="studio-text-btn"
              onClick={() => void saveCurrent()}
            >
              {saveError || "重试保存"}
            </button>
          ) : null}
          <button
            type="button"
            className="studio-secondary-btn"
            onClick={() => void regenerate()}
            disabled={generationBusy}
            data-no-wait-feedback
          >
            {generationBusy ? "AI 正在重写…" : "AI 重新生成"}
          </button>
          <button
            type="button"
            className="studio-primary-btn"
            onClick={() => void openPublish()}
            disabled={generationBusy || saveStatus === "saving"}
          >
            {isPublished ? "更新发布" : "发布主页"}
          </button>
        </div>
      </header>

      {generationError ? (
        <div className="editor-banner is-error" role="alert">
          <span>
            <strong>AI 初稿还没有准备好</strong>
            {generationError}
          </span>
          <button type="button" onClick={() => void regenerate()}>
            再试一次
          </button>
        </div>
      ) : null}
      {localRecovery ? (
        <div className="editor-banner is-recovery">
          <span>
            <strong>发现一份未保存的本地草稿</strong>
            可能来自上次网络中断或页面意外关闭。恢复会覆盖当前服务器草稿。
          </span>
          <div>
            <button type="button" onClick={restoreLocal}>
              恢复草稿
            </button>
            <button type="button" onClick={() => void discardLocal()}>
              丢弃
            </button>
          </div>
        </div>
      ) : null}
      {saveConflict ? (
        <div className="editor-banner is-error" role="alert">
          <span>
            <strong>其他窗口已经保存了更新的版本</strong>
            当前内容仍完整保留在本机。可以下载副本，或重新加载服务器上的最新草稿。
          </span>
          <div>
            <button
              type="button"
              onClick={downloadLocalCopy}
              data-no-wait-feedback
            >
              下载本地副本
            </button>
            <button type="button" onClick={() => window.location.reload()}>
              重新加载最新草稿
            </button>
          </div>
        </div>
      ) : null}

      <div className="editor-workbench">
        <aside className="editor-outline">
          <div className="editor-mode-tabs">
            <button
              type="button"
              className={panelMode === "content" ? "is-active" : ""}
              onClick={() => setPanelMode("content")}
            >
              内容
            </button>
            <button
              type="button"
              className={panelMode === "theme" ? "is-active" : ""}
              onClick={() => setPanelMode("theme")}
            >
              主题
            </button>
          </div>
          {panelMode === "content" ? (
            <nav className="editor-outline-list" aria-label="编辑内容模块">
              {CONTENT_SECTIONS.map((item, index) => (
                <button
                  type="button"
                  key={item.key}
                  className={activeSection === item.key ? "is-active" : ""}
                  onClick={() => setActiveSection(item.key)}
                >
                  <i aria-hidden="true">{String(index + 1).padStart(2, "0")}</i>
                  <span>
                    <strong>{item.label}</strong>
                    <small>{item.hint}</small>
                  </span>
                </button>
              ))}
            </nav>
          ) : (
            <div className="editor-theme-outline">
              <span>当前主题</span>
              <strong>{theme.name}</strong>
              <p>{theme.description}</p>
              <div
                className={`editor-theme-chip theme-choice-${theme.key}`}
                style={{ "--choice-accent": theme.defaultAccent } as CSSProperties}
              />
              <small>切换主题不会改变任何文字内容。</small>
            </div>
          )}
        </aside>

        <section className="editor-preview-area" aria-label="实时页面预览">
          <div className="editor-preview-toolbar">
            <div>
              <span>实时预览</span>
              <small>公开页会隐藏未勾选公开的联系方式</small>
            </div>
            <div className="preview-device-toggle" role="group" aria-label="预览尺寸">
              <button
                type="button"
                className={previewMode === "desktop" ? "is-active" : ""}
                onClick={() => setPreviewMode("desktop")}
              >
                桌面
              </button>
              <button
                type="button"
                className={previewMode === "mobile" ? "is-active" : ""}
                onClick={() => setPreviewMode("mobile")}
              >
                手机
              </button>
            </div>
          </div>
          <div className="editor-preview-scroll">
            <div
              className={`editor-preview-sheet ${
                previewMode === "mobile" ? "is-mobile" : ""
              }`}
            >
              <ResumePageView
                content={draft.content}
                themeKey={draft.themeKey}
                themeConfig={draft.themeConfig}
                mode="preview"
              />
            </div>
          </div>
        </section>

        <aside className="editor-inspector">
          {panelMode === "theme" ? (
            <div className="theme-inspector">
              <div className="inspector-heading">
                <span>主题系统</span>
                <h2>同一份内容，四种表达方式</h2>
                <p>每个主题都有独立布局、字体气质和节奏，不只是换一个颜色。</p>
              </div>
              <div className="editor-theme-list">
                {THEMES.map((option) => (
                  <button
                    type="button"
                    key={option.key}
                    className={`editor-theme-option theme-choice-${option.key} ${
                      draft.themeKey === option.key ? "is-selected" : ""
                    }`}
                    style={
                      { "--choice-accent": option.defaultAccent } as CSSProperties
                    }
                    onClick={() =>
                      applyDraft((current) => {
                        const themeConfig = normalizeThemeConfig(option.key, {
                          density: current.themeConfig.density,
                        });
                        return {
                          ...current,
                          themeKey: option.key,
                          themeConfig,
                        };
                      })
                    }
                  >
                    <span className="editor-theme-art" aria-hidden="true">
                      <i />
                      <i />
                      <i />
                    </span>
                    <span>
                      <strong>{option.name}</strong>
                      <small>{option.audience}</small>
                    </span>
                  </button>
                ))}
              </div>

              <div className="theme-option-group">
                <div className="inspector-subhead">
                  <strong>强调色</strong>
                  <span>已为当前主题预设对比度。</span>
                </div>
                <div className="theme-swatches">
                  {theme.accents.map((accent) => (
                    <button
                      type="button"
                      key={accent.value}
                      className={
                        draft.themeConfig.accent === accent.value
                          ? "is-selected"
                          : ""
                      }
                      onClick={() =>
                        applyDraft((current) => ({
                          ...current,
                          themeConfig: { ...current.themeConfig, accent: accent.value },
                        }))
                      }
                    >
                      <i style={{ background: accent.value }} />
                      <span>{accent.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="theme-option-group">
                <div className="inspector-subhead">
                  <strong>内容密度</strong>
                  <span>只影响当前主题的留白节奏。</span>
                </div>
                <div className="density-toggle">
                  <button
                    type="button"
                    className={
                      draft.themeConfig.density === "comfortable"
                        ? "is-active"
                        : ""
                    }
                    onClick={() =>
                      applyDraft((current) => ({
                        ...current,
                        themeConfig: {
                          ...current.themeConfig,
                          density: "comfortable",
                        },
                      }))
                    }
                  >
                    舒展
                  </button>
                  <button
                    type="button"
                    className={
                      draft.themeConfig.density === "compact" ? "is-active" : ""
                    }
                    onClick={() =>
                      applyDraft((current) => ({
                        ...current,
                        themeConfig: {
                          ...current.themeConfig,
                          density: "compact",
                        },
                      }))
                    }
                  >
                    紧凑
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <EditorInspector
              section={activeSection}
              content={draft.content}
              onChange={(content) =>
                applyDraft((current) => ({ ...current, content }))
              }
              title={draft.title}
              slug={draft.slug}
              onTitleChange={(title) =>
                applyDraft((current) => ({ ...current, title }))
              }
              onSlugChange={(nextSlug) =>
                applyDraft((current) => ({ ...current, slug: nextSlug }))
              }
              published={isPublished}
            />
          )}
        </aside>
      </div>

      {authOpen ? (
        <SessionRecoveryModal
          email={userEmail}
          onRecovered={() => {
            setAuthOpen(false);
            setSaveStatus("dirty");
            scheduleSave(0);
          }}
        />
      ) : null}

      <PublishDialog
        open={publishOpen}
        onClose={() => setPublishOpen(false)}
        pageId={initialPage.id}
        username={lockedUsername}
        slug={draft.slug}
        content={draft.content}
        alreadyPublished={isPublished}
        defaultIndexable={publication?.isIndexable ?? true}
        isPro={isPro}
        onContentChange={(content) =>
          applyDraft((current) => ({ ...current, content }))
        }
        onSave={saveForPublish}
        onOpenContactEditor={() => {
          setPublishOpen(false);
          setPanelMode("content");
          setActiveSection("contact");
          window.setTimeout(() => {
            const inspector = document.querySelector(".editor-inspector");
            inspector?.scrollIntoView({ behavior: "smooth", block: "nearest" });
            const firstInput = inspector?.querySelector("input");
            if (firstInput instanceof HTMLElement) {
              firstInput.focus({ preventScroll: true });
            }
          }, 80);
        }}
        onPublished={(result) => {
          setLockedUsername(result.username);
          setPublication({
            sourceRevision: revisionRef.current,
            publishedAt: result.publishedAt,
            isIndexable: result.isIndexable,
          });
          const nextDraft = { ...draftRef.current, slug: result.slug };
          draftRef.current = nextDraft;
          setDraft(nextDraft);
          void clearLocalDraft(initialPage.id);
        }}
      />
    </main>
  );
}
