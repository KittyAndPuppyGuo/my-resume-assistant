import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  isThemeKey,
  normalizeThemeConfig,
} from "@/lib/resume-pages/themes";
import type { ThemeKey } from "@/lib/resume-pages/types";

export const RESERVED_USERNAMES = new Set([
  "admin",
  "api",
  "about",
  "help",
  "login",
  "official",
  "p",
  "root",
  "studio",
  "support",
  "system",
  "www",
]);

export function apiError(code: string, message: string, status = 400) {
  return NextResponse.json(
    { ok: false, error: { code, message } },
    { status },
  );
}

export function apiOk<T>(data: T, status = 200) {
  return NextResponse.json({ ok: true, data }, { status });
}

export async function getApiUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
}

export function isValidUsername(value: string): boolean {
  return (
    value.length >= 3 &&
    value.length <= 30 &&
    /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(value) &&
    !value.includes("--") &&
    !RESERVED_USERNAMES.has(value)
  );
}

export function isValidSlug(value: string): boolean {
  return (
    value.length >= 2 &&
    value.length <= 48 &&
    /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(value) &&
    !value.includes("--")
  );
}

export function readTheme(value: unknown, fallback: ThemeKey): ThemeKey {
  return isThemeKey(value) ? value : fallback;
}

export function readThemeConfig(themeKey: ThemeKey, value: unknown) {
  return normalizeThemeConfig(themeKey, value);
}

export async function readJsonObject(
  request: Request,
): Promise<Record<string, unknown> | null> {
  try {
    const body = (await request.json()) as unknown;
    if (!body || typeof body !== "object" || Array.isArray(body)) return null;
    return body as Record<string, unknown>;
  } catch {
    return null;
  }
}
