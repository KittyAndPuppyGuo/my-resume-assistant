"use client";

import { useEffect, useState } from "react";
import {
  createPublicContent,
  type ResumePageContent,
} from "@/lib/resume-pages/types";

interface PublishResult {
  username: string;
  slug: string;
  path: string;
  publishedAt: string;
  isIndexable: boolean;
}

type QuickContactKind = "email" | "phone" | "website";

const QUICK_CONTACTS: Array<{
  kind: QuickContactKind;
  label: string;
  placeholder: string;
  type: "email" | "tel" | "url";
}> = [
  {
    kind: "email",
    label: "邮箱",
    placeholder: "you@example.com",
    type: "email",
  },
  {
    kind: "phone",
    label: "手机",
    placeholder: "+86 138 0000 0000",
    type: "tel",
  },
  {
    kind: "website",
    label: "个人网站",
    placeholder: "yourportfolio.com",
    type: "url",
  },
];

function quickContactHref(kind: QuickContactKind, value: string) {
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (kind === "email") {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)
      ? `mailto:${trimmed}`
      : "";
  }
  if (kind === "phone") {
    const digits = trimmed.replace(/[^\d+]/g, "");
    return digits ? `tel:${digits}` : "";
  }
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/\s/.test(trimmed)) return "";
  return `https://${trimmed.replace(/^\/+/, "")}`;
}

export default function PublishDialog({
  open,
  onClose,
  pageId,
  username: initialUsername,
  slug: initialSlug,
  content,
  alreadyPublished,
  defaultIndexable,
  isPro,
  onContentChange,
  onSave,
  onOpenContactEditor,
  onPublished,
}: {
  open: boolean;
  onClose: () => void;
  pageId: string;
  username: string | null;
  slug: string;
  content: ResumePageContent;
  alreadyPublished: boolean;
  defaultIndexable: boolean;
  isPro: boolean;
  onContentChange: (content: ResumePageContent) => void;
  onSave: () => Promise<number | null>;
  onOpenContactEditor: () => void;
  onPublished: (result: PublishResult) => void;
}) {
  const [username, setUsername] = useState(initialUsername ?? "");
  const [pageSlug, setPageSlug] = useState(initialSlug);
  const [isIndexable, setIsIndexable] = useState(defaultIndexable);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PublishResult | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    setUsername(initialUsername ?? "");
    setPageSlug(initialSlug);
    setError(null);
    setResult(null);
    setCopied(false);
    setIsIndexable(defaultIndexable);
  }, [defaultIndexable, initialUsername, initialSlug, open]);

  if (!open) return null;

  const publicContent = createPublicContent(content);
  const checks = [
    {
      ok: Boolean(publicContent.basics.fullName),
      label: "已填写姓名",
    },
    {
      ok: Boolean(publicContent.basics.headline),
      label: "已填写个人定位",
    },
    {
      ok: publicContent.contacts.length > 0,
      label: "至少公开一种联系方式",
    },
  ];
  const canPublish = checks.every((item) => item.ok);
  const hasPublicContact = publicContent.contacts.length > 0;
  const publicUrl =
    result && typeof window !== "undefined"
      ? `${window.location.origin}${result.path}`
      : "";

  function updateQuickContact(
    definition: (typeof QUICK_CONTACTS)[number],
    value: string,
  ) {
    const contacts = [...content.contacts];
    const index = contacts.findIndex(
      (contact) => contact.kind === definition.kind,
    );
    const nextContact = {
      id:
        index >= 0
          ? contacts[index].id
          : `contact-quick-${definition.kind}`,
      kind: definition.kind,
      label:
        index >= 0 && contacts[index].label
          ? contacts[index].label
          : definition.label,
      value,
      href: quickContactHref(definition.kind, value),
      // Editing a value in this panel is an explicit choice to make it public.
      isPublic: value.trim().length > 0,
    };
    if (index >= 0) contacts[index] = nextContact;
    else contacts.push(nextContact);
    onContentChange({ ...content, contacts });
  }

  function toggleQuickContact(
    definition: (typeof QUICK_CONTACTS)[number],
    checked: boolean,
  ) {
    const contacts = [...content.contacts];
    const index = contacts.findIndex(
      (contact) => contact.kind === definition.kind,
    );
    if (index >= 0) {
      contacts[index] = { ...contacts[index], isPublic: checked };
    } else if (checked) {
      contacts.push({
        id: `contact-quick-${definition.kind}`,
        kind: definition.kind,
        label: definition.label,
        value: "",
        href: "",
        isPublic: true,
      });
    }
    onContentChange({ ...content, contacts });
  }

  async function handlePublish() {
    setBusy(true);
    setError(null);
    try {
      if (!isPro) {
        const response = await fetch("/api/billing/checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pageId }),
        });
        const payload = (await response.json()) as
          | { ok: true; data: { checkoutUrl: string } }
          | { ok: false; error: { code: string; message: string } };
        if (response.status === 401) {
          window.location.href = `/login?next=${encodeURIComponent(
            `/studio/resume-pages/${pageId}/edit`,
          )}`;
          return;
        }
        if (response.status === 409 && !payload.ok) {
          window.location.reload();
          return;
        }
        if (!response.ok || !payload.ok) {
          setError(
            payload.ok
              ? "暂时无法创建支付页面，请稍后重试。"
              : payload.error.message,
          );
          return;
        }
        window.location.assign(payload.data.checkoutUrl);
        return;
      }
      const latestRevision = await onSave();
      if (latestRevision === null) {
        setError(
          "刚才填写的内容还没有保存成功。请检查登录状态或网络后重试。",
        );
        return;
      }
      const response = await fetch(`/api/resume-pages/${pageId}/publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username,
          slug: pageSlug,
          isIndexable,
          expectedRevision: latestRevision,
        }),
      });
      const payload = (await response.json()) as
        | { ok: true; data: PublishResult }
        | { ok: false; error: { message: string } };
      if (!response.ok || !payload.ok) {
        setError(payload.ok ? "发布失败，请稍后重试。" : payload.error.message);
        return;
      }
      setResult(payload.data);
      onPublished(payload.data);
    } catch {
      setError("网络异常，发布状态暂时无法确认，请稍后刷新查看。");
    } finally {
      setBusy(false);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="studio-modal-backdrop" role="presentation">
      <section
        className="publish-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="publish-modal-title"
      >
        <button
          type="button"
          className="studio-modal-close"
          onClick={onClose}
          aria-label="关闭发布窗口"
        >
          ×
        </button>
        {result ? (
          <div className="publish-success">
            <span className="publish-success-mark" aria-hidden="true">
              ✓
            </span>
            <p className="studio-kicker">已经上线</p>
            <h2 id="publish-modal-title">你的个人主页现在可以被访问了</h2>
            <p>公开链接无需登录，适合放进邮件、聊天、简历或社交资料。</p>
            <div className="publish-link-box">
              <code>{publicUrl}</code>
              <button type="button" onClick={copyLink}>
                {copied ? "已复制" : "复制链接"}
              </button>
            </div>
            <div className="publish-success-actions">
              <a
                className="studio-primary-btn"
                href={result.path}
                target="_blank"
                rel="noreferrer"
              >
                打开公开主页
              </a>
              <button
                type="button"
                className="studio-secondary-btn"
                onClick={onClose}
              >
                返回继续编辑
              </button>
            </div>
          </div>
        ) : (
          <>
            <p className="studio-kicker">
              {alreadyPublished ? "更新公开页" : "发布个人主页"}
            </p>
            <h2 id="publish-modal-title">
              {alreadyPublished
                ? "把最新的草稿同步到公开页"
                : "把你的个人主页放到线上"}
            </h2>
            <p className="publish-intro">
              公开页只包含允许公开的联系方式，不会展示匹配分数、能力差距或未确认的内部信息。
            </p>

            <div className="publish-checks">
              {checks.map((check) => (
                <span
                  className={check.ok ? "is-ready" : ""}
                  key={check.label}
                >
                  <i aria-hidden="true">{check.ok ? "✓" : "!"}</i>
                  {check.label}
                </span>
              ))}
            </div>

            <section
              className={`publish-membership-card ${
                isPro ? "is-active" : ""
              }`}
              aria-label="AI 简历会员"
            >
              <div>
                <span>{isPro ? "Pro 已生效" : "发布主页需要 Pro"}</span>
                <h3>
                  {isPro
                    ? "AI 简历会员可以使用发布与更新权益"
                    : "开通 AI 简历会员，发布和更新公开主页"}
                </h3>
                <p>
                  {isPro
                    ? "付款或续费状态发生变化时，权益会通过安全回调自动同步。"
                    : "订阅后返回当前页面，即可发布第一版主页或同步最新修改。"}
                </p>
              </div>
              <div className="publish-membership-price">
                <strong>USD 1.00</strong>
                <span>/ 月</span>
              </div>
            </section>

            <section
              className={`publish-contact-card ${
                hasPublicContact ? "is-ready" : ""
              }`}
              aria-labelledby="publish-contact-title"
            >
              <div className="publish-contact-head">
                <div>
                  <span>
                    {hasPublicContact ? "已准备公开联系方式" : "还差一步"}
                  </span>
                  <h3 id="publish-contact-title">
                    在这里填写访客可以联系你的方式
                  </h3>
                </div>
                <button type="button" onClick={onOpenContactEditor}>
                  编辑微信、GitHub 等
                </button>
              </div>
              <p className="publish-contact-help">
                在这里输入或修改后会设为公开；已有内容默认不公开，勾选右侧“公开”即可。
              </p>
              <div className="publish-contact-rows">
                {QUICK_CONTACTS.map((definition) => {
                  const contact = content.contacts.find(
                    (item) => item.kind === definition.kind,
                  );
                  const value = contact?.value ?? "";
                  const isPublic = contact?.isPublic === true;
                  return (
                    <div
                      className={`publish-contact-row ${
                        isPublic && value.trim() ? "is-public" : ""
                      }`}
                      key={definition.kind}
                    >
                      <label htmlFor={`publish-contact-${definition.kind}`}>
                        {definition.label}
                      </label>
                      <input
                        id={`publish-contact-${definition.kind}`}
                        type={definition.type}
                        value={value}
                        placeholder={definition.placeholder}
                        autoComplete={
                          definition.kind === "email"
                            ? "email"
                            : definition.kind === "phone"
                              ? "tel"
                              : "url"
                        }
                        onChange={(event) =>
                          updateQuickContact(definition, event.target.value)
                        }
                      />
                      <label className="publish-contact-visibility">
                        <input
                          type="checkbox"
                          checked={isPublic}
                          disabled={!value.trim()}
                          onChange={(event) =>
                            toggleQuickContact(definition, event.target.checked)
                          }
                        />
                        <span>
                          <i aria-hidden="true" />
                          公开
                        </span>
                      </label>
                    </div>
                  );
                })}
              </div>
            </section>

            <div className="publish-fields">
              <label className="studio-field">
                <span>用户名</span>
                <div className="publish-path-field">
                  <small>/p/</small>
                  <input
                    type="text"
                    value={username}
                    onChange={(event) =>
                      setUsername(
                        event.target.value
                          .toLowerCase()
                          .replace(/[^a-z0-9-]/g, ""),
                      )
                    }
                    placeholder="chen-yizhou"
                    disabled={Boolean(initialUsername)}
                    autoComplete="username"
                  />
                </div>
                <small>
                  {initialUsername
                    ? "用户名首次发布后已锁定，保证旧链接稳定。"
                    : "3–30 位小写字母、数字或连字符。首次发布后将锁定。"}
                </small>
              </label>
              <label className="studio-field">
                <span>主页短地址</span>
                <div className="publish-path-field">
                  <small>/{username || "用户名"}/</small>
                  <input
                    type="text"
                    value={pageSlug}
                    onChange={(event) =>
                      setPageSlug(
                        event.target.value
                          .toLowerCase()
                          .replace(/[^a-z0-9-]/g, ""),
                      )
                    }
                    placeholder="frontend-engineer"
                  />
                </div>
                <small>2–48 位小写字母、数字或连字符。</small>
              </label>
            </div>

            <label className="inspector-toggle publish-index-toggle">
              <input
                type="checkbox"
                checked={isIndexable}
                onChange={(event) => setIsIndexable(event.target.checked)}
              />
              <span>
                <strong>允许搜索引擎收录</strong>
                <small>关闭后仍可通过链接访问，但页面会输出 noindex。</small>
              </span>
            </label>

            {error ? (
              <div className="studio-alert is-error" role="alert">
                {error}
              </div>
            ) : null}

            <div className="publish-actions">
              <button
                type="button"
                className="studio-secondary-btn"
                onClick={onClose}
              >
                先不发布
              </button>
              <button
                type="button"
                className="studio-primary-btn"
                onClick={handlePublish}
                disabled={busy || (isPro && !canPublish)}
              >
                {busy
                  ? isPro
                    ? "正在生成公开快照…"
                    : "正在前往支付页面…"
                  : !isPro
                    ? "订阅 Pro · USD 1/月"
                    : alreadyPublished
                      ? "更新公开页"
                      : "发布并生成链接"}
              </button>
            </div>
            {!isPro ? (
              <p className="publish-block-note">
                订阅成功后返回此页面，再点击发布即可。
              </p>
            ) : !canPublish ? (
              <p className="publish-block-note">
                在上方填写或公开至少一种联系方式后，即可发布。
              </p>
            ) : null}
          </>
        )}
      </section>
    </div>
  );
}
