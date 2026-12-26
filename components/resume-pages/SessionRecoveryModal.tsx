"use client";

import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

export default function SessionRecoveryModal({
  email,
  onRecovered,
}: {
  email: string;
  onRecovered: () => void;
}) {
  const [account, setAccount] = useState(email);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: account,
      password,
    });
    if (signInError) {
      setError(
        signInError.message.includes("Invalid login credentials")
          ? "邮箱或密码不正确。"
          : "登录失败，请检查网络或账号信息。",
      );
      setBusy(false);
      return;
    }
    setBusy(false);
    onRecovered();
  }

  return (
    <div
      className="studio-modal-backdrop is-auth-recovery"
      role="presentation"
    >
      <section
        className="session-recovery-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="session-recovery-title"
      >
        <div className="session-recovery-mark" aria-hidden="true">
          ↻
        </div>
        <p className="studio-kicker">登录已过期</p>
        <h2 id="session-recovery-title">继续编辑，无需离开当前页面</h2>
        <p>
          你的内容仍保留在编辑器中，并已备份到本机。重新验证账号后会继续保存。
        </p>
        <form onSubmit={handleSubmit}>
          <label className="studio-field">
            <span>邮箱</span>
            <input
              type="email"
              value={account}
              onChange={(event) => setAccount(event.target.value)}
              autoComplete="email"
              required
            />
          </label>
          <label className="studio-field">
            <span>密码</span>
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              minLength={6}
              required
              autoFocus
            />
          </label>
          {error ? (
            <p className="session-recovery-error" role="alert">
              {error}
            </p>
          ) : null}
          <button
            type="submit"
            className="studio-primary-btn"
            disabled={busy}
          >
            {busy ? "正在验证…" : "重新登录并继续"}
          </button>
        </form>
      </section>
    </div>
  );
}
