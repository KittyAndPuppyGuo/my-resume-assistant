"use client";

import {
  useEffect,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";

type Mode = "login" | "register";

function friendlyAuthError(message: string) {
  if (message.includes("Invalid login credentials")) {
    return "邮箱或密码不正确。";
  }
  if (message.includes("Email not confirmed")) {
    return "邮箱尚未验证，请先查收验证邮件。";
  }
  if (message.includes("User already registered")) {
    return "该邮箱已注册，请直接登录。";
  }
  if (message.includes("Password should be at least")) {
    return "密码至少需要 6 位。";
  }
  if (message.includes("Unable to validate email")) {
    return "请输入有效的邮箱地址。";
  }
  return message;
}

export default function AuthForm({
  onAuthenticated,
}: {
  onAuthenticated: () => void;
}) {
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createClient();
    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setUser(data.session?.user ?? null);
      setReady(true);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setReady(true);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const supabase = createClient();

    setBusy(true);
    setError(null);
    setInfo(null);

    if (password.length < 6) {
      setError("密码至少需要 6 位。");
      setBusy(false);
      return;
    }

    if (mode === "register") {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            display_name: displayName.trim() || email.split("@")[0],
          },
        },
      });

      if (error) {
        setError(friendlyAuthError(error.message));
      } else if (data.session) {
        setUser(data.session.user);
        onAuthenticated();
      } else {
        setInfo("注册成功，请前往邮箱完成验证后再登录。");
      }
    } else {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        setError(friendlyAuthError(error.message));
      } else {
        setUser(data.user);
        onAuthenticated();
      }
    }

    setBusy(false);
  }

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) {
      return;
    }

    event.preventDefault();
    const tabs = Array.from(
      event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>(
        '[role="tab"]',
      ) ?? [],
    );
    const currentIndex = tabs.indexOf(event.currentTarget);
    let nextIndex = currentIndex;

    if (event.key === "ArrowLeft") {
      nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
    } else if (event.key === "ArrowRight") {
      nextIndex = (currentIndex + 1) % tabs.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = tabs.length - 1;
    }

    tabs[nextIndex]?.focus();
    tabs[nextIndex]?.click();
  }

  async function handleLogout() {
    const supabase = createClient();
    setBusy(true);
    await supabase.auth.signOut();
    setUser(null);
    setBusy(false);
  }

  if (!ready) {
    return <div className="auth-card auth-loading">正在加载登录状态…</div>;
  }

  if (user) {
    return (
      <div className="auth-card auth-logged-in">
        <strong>{user.email}</strong>
        <p>你已经登录。</p>
        <div className="auth-logged-actions">
          <button
            type="button"
            className="primary-btn"
            onClick={onAuthenticated}
          >
            进入主页
          </button>
          <button
            type="button"
            className="auth-secondary-btn"
            onClick={handleLogout}
            disabled={busy}
          >
            退出登录
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-card">
      <div
        className="auth-tabs"
        role="tablist"
        aria-label="登录或注册"
        aria-orientation="horizontal"
      >
        <button
          type="button"
          id="auth-login-tab"
          role="tab"
          aria-selected={mode === "login"}
          aria-controls="auth-panel"
          tabIndex={mode === "login" ? 0 : -1}
          className="auth-tab"
          onKeyDown={handleTabKeyDown}
          onClick={() => {
            setMode("login");
            setError(null);
            setInfo(null);
          }}
        >
          登录
        </button>
        <button
          type="button"
          id="auth-register-tab"
          role="tab"
          aria-selected={mode === "register"}
          aria-controls="auth-panel"
          tabIndex={mode === "register" ? 0 : -1}
          className="auth-tab"
          onKeyDown={handleTabKeyDown}
          onClick={() => {
            setMode("register");
            setError(null);
            setInfo(null);
          }}
        >
          注册
        </button>
      </div>

      <div
        id="auth-panel"
        role="tabpanel"
        aria-labelledby={`${mode}-tab`}
      >
        <form className="auth-form" onSubmit={handleSubmit}>
          {mode === "register" ? (
            <label className="auth-field">
              昵称
              <input
                className="auth-input"
                type="text"
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                placeholder="可选，默认使用邮箱前缀"
                autoComplete="nickname"
              />
            </label>
          ) : null}

          <label className="auth-field">
            邮箱
            <input
              className="auth-input"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              required
            />
          </label>

          <label className="auth-field">
            密码
            <input
              className="auth-input"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="至少 6 位"
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
              minLength={6}
              required
            />
          </label>

          <button
            type="submit"
            className="primary-btn auth-submit"
            disabled={busy}
          >
            {busy ? "处理中…" : mode === "login" ? "登录" : "注册"}
          </button>
        </form>

        {error ? <p className="auth-error">{error}</p> : null}
        {info ? <p className="auth-info">{info}</p> : null}
      </div>
    </div>
  );
}
