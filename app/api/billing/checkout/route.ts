import { WaffoPancakeError } from "@waffo/pancake-ts";
import {
  apiError,
  apiOk,
  getApiUser,
  readJsonObject,
} from "@/lib/resume-pages/api";
import { getWaffoClient } from "@/lib/waffo/client";
import {
  getWaffoBillingConfig,
  WaffoConfigurationError,
} from "@/lib/waffo/config";
import { hasProAccess } from "@/lib/waffo/repository";

export const runtime = "nodejs";

const PAGE_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function siteOrigin(request: Request): string {
  return (
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") ||
    process.env.URL?.replace(/\/+$/, "") ||
    new URL(request.url).origin
  );
}

export async function POST(request: Request) {
  const user = await getApiUser();
  if (!user) {
    return apiError("UNAUTHORIZED", "请先登录后再订阅。", 401);
  }
  if (await hasProAccess(user.id)) {
    return apiError("ALREADY_PRO", "当前账号已经是 Pro 会员。", 409);
  }

  const body = (await readJsonObject(request)) ?? {};
  const pageId =
    typeof body.pageId === "string" && PAGE_ID_PATTERN.test(body.pageId)
      ? body.pageId
      : null;

  try {
    const config = getWaffoBillingConfig();
    const client = getWaffoClient();
    const successUrl = new URL("/billing/success", siteOrigin(request));
    if (pageId) successUrl.searchParams.set("pageId", pageId);

    const checkout = await client.checkout.authenticated.create({
      productId: config.productId,
      currency: "USD",
      buyerIdentity: user.id,
      buyerEmail: user.email ?? undefined,
      successUrl: successUrl.toString(),
      language: "zh-Hans",
      metadata: {
        supabaseUserId: user.id,
        plan: "pro-monthly",
        ...(pageId ? { resumePageId: pageId } : {}),
      },
    });
    return apiOk({ checkoutUrl: checkout.checkoutUrl });
  } catch (error) {
    if (error instanceof WaffoConfigurationError) {
      return apiError(
        "BILLING_NOT_CONFIGURED",
        "支付服务尚未完成配置，请稍后重试。",
        503,
      );
    }
    if (error instanceof WaffoPancakeError) {
      return apiError(
        "CHECKOUT_FAILED",
        "暂时无法创建支付页面，请稍后重试。",
        error.status >= 500 ? 502 : 400,
      );
    }
    return apiError(
      "CHECKOUT_FAILED",
      "暂时无法创建支付页面，请稍后重试。",
      500,
    );
  }
}
