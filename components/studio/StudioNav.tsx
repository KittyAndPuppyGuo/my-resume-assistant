"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { clearAllLocalDrafts } from "@/lib/resume-pages/local-draft";

export default function StudioNav({ userEmail }: { userEmail: string }) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    await clearAllLocalDrafts();
    router.replace("/login");
    router.refresh();
  }

  const pagesActive = pathname.startsWith("/studio/resume-pages");

  return (
    <aside className="studio-rail">
      <Link href="/studio/resume-pages" className="studio-brand">
        <span className="studio-brand-mark">AI</span>
        <span>
          <strong>AI 求职助手</strong>
          <small>个人主页工作室</small>
        </span>
      </Link>

      <nav className="studio-nav" aria-label="工作台导航">
        <Link href="/" className={pathname === "/" ? "is-active" : ""}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 18V9m7 9V5m7 13v-7" />
            <path d="M3 20h18" />
          </svg>
          <span>
            <strong>求职分析</strong>
            <small>匹配诊断与面试准备</small>
          </span>
        </Link>
        <Link
          href="/studio/resume-pages"
          className={pagesActive ? "is-active" : ""}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <rect x="4" y="3" width="16" height="18" rx="2" />
            <path d="M8 8h8M8 12h5M8 16h7" />
          </svg>
          <span>
            <strong>在线简历页</strong>
            <small>生成、编辑与发布主页</small>
          </span>
        </Link>
      </nav>

      <div className="studio-rail-note">
        <span>当前工作台</span>
        <strong>把经历整理成机会</strong>
        <p>分析与主页共享同一份求职材料，不必重复上传。</p>
      </div>

      <div className="studio-account">
        <div>
          <small>已登录</small>
          <span title={userEmail}>{userEmail}</span>
        </div>
        <button type="button" onClick={handleLogout}>
          退出
        </button>
      </div>
    </aside>
  );
}
