"use client";

import { useState, type CSSProperties } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getTheme } from "@/lib/resume-pages/themes";
import type { ResumePageRecord } from "@/lib/resume-pages/types";

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function ResumePageList({
  initialPages,
  username: initialUsername,
}: {
  initialPages: ResumePageRecord[];
  username: string | null;
}) {
  const router = useRouter();
  const [pages, setPages] = useState(initialPages);
  const username = initialUsername;
  const [pendingAction, setPendingAction] = useState<{
    pageId: string;
    action: "delete" | "unpublish";
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleUnpublish(pageId: string) {
    if (!window.confirm("下线后，访客将无法访问这个公开链接，草稿会保留。")) {
      return;
    }
    setPendingAction({ pageId, action: "unpublish" });
    setError(null);
    try {
      const response = await fetch(`/api/resume-pages/${pageId}/unpublish`, {
        method: "POST",
      });
      if (!response.ok) throw new Error();
      setPages((current) =>
        current.map((page) =>
          page.id === pageId ? { ...page, publication: null } : page,
        ),
      );
      router.refresh();
    } catch {
      setError("下线失败，请稍后重试。");
    } finally {
      setPendingAction(null);
    }
  }

  async function handleDelete(pageId: string, title: string) {
    if (
      !window.confirm(
        `确定永久删除“${title}”吗？草稿和公开页都会删除，且无法恢复。`,
      )
    ) {
      return;
    }
    setPendingAction({ pageId, action: "delete" });
    setError(null);
    try {
      const response = await fetch(`/api/resume-pages/${pageId}`, {
        method: "DELETE",
      });
      if (!response.ok) throw new Error();
      setPages((current) => current.filter((page) => page.id !== pageId));
      router.refresh();
    } catch {
      setError("删除失败，请稍后重试。");
    } finally {
      setPendingAction(null);
    }
  }

  if (pages.length === 0) {
    return (
      <main className="studio-page library-page">
        <header className="studio-page-head">
          <div>
            <p className="studio-kicker">在线简历页</p>
            <h1>把履历变成让人愿意继续了解的主页。</h1>
            <p>从一份 PDF 或已有分析开始，AI 会整理内容，你负责决定如何被看见。</p>
          </div>
          <span className="studio-step-mark">工作台</span>
        </header>
        <section className="library-empty">
          <div className="library-empty-art" aria-hidden="true">
            <span />
            <i />
            <i />
          </div>
          <div>
            <p className="studio-kicker">还没有个人主页</p>
            <h2>第一版主页，从你最熟悉的一份简历开始。</h2>
            <p>
              支持上传 PDF 或直接选择历史分析。生成后可以自由编辑内容、切换四套主题，并在准备好时发布。
            </p>
            <Link href="/studio/resume-pages/new" className="studio-primary-btn">
              生成第一版主页
            </Link>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="studio-page library-page">
      <header className="studio-page-head">
        <div>
          <p className="studio-kicker">在线简历页</p>
          <h1>你的个人主页，随时保持最新。</h1>
          <p>编辑草稿不会改变公开页；只有明确发布或更新发布，访客才会看到新内容。</p>
        </div>
        <Link href="/studio/resume-pages/new" className="studio-primary-btn">
          ＋ 新建主页
        </Link>
      </header>

      {error ? (
        <div className="studio-alert is-error" role="alert">
          {error}
        </div>
      ) : null}

      <section className="library-grid" aria-label="我的在线简历页">
        {pages.map((page) => {
          const theme = getTheme(page.themeKey);
          const isDeleting =
            pendingAction?.pageId === page.id &&
            pendingAction.action === "delete";
          const isUnpublishing =
            pendingAction?.pageId === page.id &&
            pendingAction.action === "unpublish";
          const published = Boolean(page.publication);
          const unpublishedChanges =
            published &&
            page.publication?.sourceRevision !== page.revision;
          const publicPath =
            username && published
              ? `/p/${username}/${page.slug}`
              : null;
          return (
            <article
              className={`library-card library-theme-${page.themeKey}`}
              key={page.id}
              style={
                {
                  "--card-accent": page.themeConfig.accent,
                } as CSSProperties
              }
            >
              <div className="library-card-visual" aria-hidden="true">
                <span className="library-card-monogram">
                  {page.content.basics.fullName.slice(0, 2) || "ME"}
                </span>
                <div>
                  <i />
                  <i />
                  <i />
                </div>
                <small>{theme.name}</small>
              </div>
              <div className="library-card-body">
                <div className="library-card-status">
                  <span className={published ? "is-live" : ""}>
                    <i aria-hidden="true" />
                    {published ? "已发布" : "草稿"}
                  </span>
                  {unpublishedChanges ? <em>有未发布修改</em> : null}
                </div>
                <h2>{page.title}</h2>
                <p>
                  {page.content.basics.fullName || "未填写姓名"}
                  {page.content.basics.headline
                    ? ` · ${page.content.basics.headline}`
                    : ""}
                </p>
                <div className="library-card-meta">
                  <span>最近修改 {formatDate(page.updatedAt)}</span>
                  {page.publication ? (
                    <span>
                      发布于 {formatDate(page.publication.publishedAt)}
                    </span>
                  ) : null}
                </div>
                <div className="library-card-actions">
                  <Link
                    href={`/studio/resume-pages/${page.id}/edit`}
                    className="studio-primary-btn"
                  >
                    继续编辑
                  </Link>
                  {publicPath ? (
                    <>
                      <a
                        href={publicPath}
                        target="_blank"
                        rel="noreferrer"
                        className="studio-secondary-btn"
                      >
                        打开公开页
                      </a>
                      <button
                        type="button"
                        className="library-icon-btn"
                        data-no-wait-feedback
                        onClick={() => {
                          const url = `${window.location.origin}${publicPath}`;
                          void navigator.clipboard.writeText(url);
                        }}
                        title="复制公开链接"
                      >
                        复制链接
                      </button>
                    </>
                  ) : null}
                </div>
                <div className="library-card-danger">
                  {published ? (
                    <button
                      type="button"
                      onClick={() => void handleUnpublish(page.id)}
                      disabled={pendingAction !== null}
                      aria-busy={isUnpublishing}
                      data-no-wait-feedback
                    >
                      {isUnpublishing ? (
                        <span
                          className="library-action-pending"
                          role="status"
                          aria-live="polite"
                        >
                          <i aria-hidden="true" />
                          请稍候…
                        </span>
                      ) : (
                        "下线"
                      )}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => void handleDelete(page.id, page.title)}
                    disabled={pendingAction !== null}
                    aria-busy={isDeleting}
                    data-no-wait-feedback
                  >
                    {isDeleting ? (
                      <span
                        className="library-action-pending"
                        role="status"
                        aria-live="polite"
                      >
                        <i aria-hidden="true" />
                        请稍候…
                      </span>
                    ) : (
                      "删除"
                    )}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </section>
    </main>
  );
}
