"use client";

import { useRouter } from "next/navigation";
import AuthForm from "@/components/AuthForm";
import { safeNextPath } from "@/lib/auth";

export default function LoginPage() {
  const router = useRouter();

  function handleAuthenticated() {
    const next = new URLSearchParams(window.location.search).get("next");
    router.replace(safeNextPath(next));
  }

  return (
    <main className="auth-page">
      <div className="auth-page-inner">
        <div className="auth-brand-mark" aria-hidden="true">
          AI
        </div>
        <h1 className="auth-page-title">AI 求职助手</h1>
        <p className="auth-page-sub">
          登录后，上传简历并粘贴岗位描述，开始你的求职准备。
        </p>
          <AuthForm onAuthenticated={handleAuthenticated} />
      </div>
    </main>
  );
}
