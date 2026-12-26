import { NextResponse } from "next/server";
import { verifyWebhook } from "@waffo/pancake-ts";
import {
  getWaffoEnvironment,
  getWaffoStoreId,
} from "@/lib/waffo/config";
import { processWaffoWebhookEvent } from "@/lib/waffo/repository";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-waffo-signature");
  if (!signature) {
    return NextResponse.json(
      { ok: false, error: "Missing X-Waffo-Signature." },
      { status: 401 },
    );
  }

  let event;
  try {
    event = verifyWebhook<unknown>(rawBody, signature, {
      environment: getWaffoEnvironment(),
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid webhook signature." },
      { status: 401 },
    );
  }

  if (
    event.storeId !== getWaffoStoreId() ||
    event.mode !== getWaffoEnvironment()
  ) {
    return NextResponse.json(
      { ok: false, error: "Webhook target does not match this deployment." },
      { status: 400 },
    );
  }

  try {
    const result = await processWaffoWebhookEvent(event);
    return NextResponse.json({ ok: true, ...result });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Webhook processing failed." },
      { status: 500 },
    );
  }
}
