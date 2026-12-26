"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type ConfirmationState = "pending" | "active" | "timeout" | "error";

interface StatusPayload {
  ok: boolean;
  data?: {
    isPro: boolean;
  };
  error?: {
    code: string;
  };
}

export default function BillingSuccessClient({
  pageId,
}: {
  pageId: string | null;
}) {
  const router = useRouter();
  const [state, setState] = useState<ConfirmationState>("pending");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    let timer: number | null = null;
    let attempts = 0;

    async function checkStatus() {
      attempts += 1;
      try {
        const response = await fetch("/api/billing/status", {
          cache: "no-store",
        });
        const payload = (await response.json()) as StatusPayload;
        if (response.status === 401) {
          router.replace(
            `/login?next=${encodeURIComponent(
              `/billing/success${pageId ? `?pageId=${pageId}` : ""}`,
            )}`,
          );
          return;
        }
        if (!active) return;
        if (response.ok && payload.ok && payload.data?.isPro) {
          setState("active");
          return;
        }
        if (attempts >= 20) {
          setState("timeout");
          return;
        }
        timer = window.setTimeout(checkStatus, 1500);
      } catch {
        if (!active) return;
        if (attempts >= 20) setState("error");
        else timer = window.setTimeout(checkStatus, 2000);
      }
    }

    void checkStatus();
    return () => {
      active = false;
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [attempt, pageId, router]);

  const editPath = pageId
    ? `/studio/resume-pages/${pageId}/edit`
    : "/studio/resume-pages";

  return (
    <main className="billing-result-page">
      <section className="billing-result-card" aria-live="polite">
        {state === "pending" ? (
          <>
            <span className="billing-result-spinner" aria-hidden="true" />
            <p className="studio-kicker">正在确认订阅</p>
            <h1>付款页面已返回，正在同步会员权益。</h1>
            <p>
              会员权益以 Waffo 的安全回调为准，通常几秒内完成。请不要关闭此页面。
            </p>
          </>
        ) : null}
        {state === "active" ? (
          <>
            <span className="billing-result-check" aria-hidden="true">
              ✓
            </span>
            <p className="studio-kicker">订阅已生效</p>
            <h1>AI 简历会员已开通。</h1>
            <p>你现在可以发布和更新公开在线简历主页，会员状态会自动续期。</p>
            <div className="billing-result-actions">
              <Link href={editPath} className="studio-primary-btn">
                {pageId ? "返回主页并发布" : "进入个人主页工作室"}
              </Link>
              <Link href="/" className="studio-secondary-btn">
                返回工作台
              </Link>
            </div>
          </>
        ) : null}
        {state === "timeout" || state === "error" ? (
          <>
            <span className="billing-result-wait" aria-hidden="true">
              !
            </span>
            <p className="studio-kicker">仍在确认</p>
            <h1>付款已返回，但会员权益尚未同步。</h1>
            <p>
              Waffo 可能仍在处理回调。你可以稍后刷新，已完成的付款不会丢失。
            </p>
            <div className="billing-result-actions">
              <button
                type="button"
                className="studio-primary-btn"
                onClick={() => {
                  setState("pending");
                  setAttempt((value) => value + 1);
                }}
              >
                重新检查
              </button>
              <Link href={editPath} className="studio-secondary-btn">
                返回主页工作室
              </Link>
            </div>
          </>
        ) : null}
      </section>
    </main>
  );
}
