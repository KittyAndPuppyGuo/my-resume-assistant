import type { QueryResultRow } from "pg";
import {
  WebhookEventType,
  type WebhookEvent,
} from "@waffo/pancake-ts";
import { getDb } from "@/lib/db";
import {
  getProMonthlyProductId,
  getWaffoEnvironment,
  getWaffoStoreId,
  type WaffoEnvironment,
} from "@/lib/waffo/config";

type SubscriptionStatus =
  | "active"
  | "trialing"
  | "canceling"
  | "canceled"
  | "past_due"
  | "incomplete"
  | "expired";

interface SubscriptionRow extends QueryResultRow {
  status: SubscriptionStatus;
  current_period_end: Date | string | null;
  cancel_at_period_end: boolean;
}

export interface BillingStatus {
  isPro: boolean;
  environment: WaffoEnvironment;
  subscription: {
    status: SubscriptionStatus;
    currentPeriodEnd: string | null;
    cancelAtPeriodEnd: boolean;
  } | null;
}

function stringValue(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : null;
}

function dateValue(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : value;
}

function subscriptionStatusForEvent(
  eventType: string,
): SubscriptionStatus | null {
  switch (eventType) {
    case WebhookEventType.SubscriptionActivated:
    case WebhookEventType.SubscriptionRenewed:
    case WebhookEventType.SubscriptionRecovered:
    case WebhookEventType.SubscriptionUncanceled:
    case WebhookEventType.SubscriptionPlanChanged:
      return "active";
    case WebhookEventType.SubscriptionCanceling:
      return "canceling";
    case WebhookEventType.SubscriptionCanceled:
      return "canceled";
    case WebhookEventType.SubscriptionPastDue:
      return "past_due";
    default:
      return null;
  }
}

function toIso(value: Date | string): string {
  return value instanceof Date
    ? value.toISOString()
    : new Date(value).toISOString();
}

export async function getUserBillingStatus(
  userId: string,
): Promise<BillingStatus> {
  const environment = getWaffoEnvironment();
  const result = await getDb().query<SubscriptionRow>(
    `select status, current_period_end, cancel_at_period_end
     from public.waffo_subscriptions
     where user_id = $1
       and environment = $2
       and (
         status in ('active', 'trialing')
         or (
           status = 'canceling'
           and (current_period_end is null or current_period_end > now())
         )
       )
     order by updated_at desc
     limit 1`,
    [userId, environment],
  );
  const row = result.rows[0];
  return {
    isPro: Boolean(row),
    environment,
    subscription: row
      ? {
          status: row.status,
          currentPeriodEnd: row.current_period_end
            ? toIso(row.current_period_end)
            : null,
          cancelAtPeriodEnd: row.cancel_at_period_end,
        }
      : null,
  };
}

export async function hasProAccess(userId: string): Promise<boolean> {
  return (await getUserBillingStatus(userId)).isPro;
}

export async function processWaffoWebhookEvent(
  event: WebhookEvent<unknown>,
): Promise<{ duplicate: boolean; applied: boolean }> {
  const environment = getWaffoEnvironment();
  const storeId = getWaffoStoreId();
  if (event.mode !== environment || event.storeId !== storeId) {
    throw new Error("Webhook environment or store does not match configuration.");
  }

  const data =
    event.data && typeof event.data === "object"
      ? (event.data as unknown as Record<string, unknown>)
      : {};
  const status = subscriptionStatusForEvent(event.eventType);
  const orderId = stringValue(data.orderId);
  const metadata =
    data.orderMetadata &&
    typeof data.orderMetadata === "object" &&
    !Array.isArray(data.orderMetadata)
      ? (data.orderMetadata as Record<string, unknown>)
      : {};
  const declaredUserId =
    stringValue(data.merchantProvidedBuyerIdentity) ??
    stringValue(metadata.supabaseUserId);

  const db = getDb();
  const client = await db.connect();
  try {
    await client.query("begin");
    const inserted = await client.query<{ id: string }>(
      `insert into public.waffo_webhook_events
         (environment, store_id, event_type, event_id, payload)
       values ($1, $2, $3, $4, $5::jsonb)
       on conflict (environment, store_id, event_type, event_id) do nothing
       returning id`,
      [
        environment,
        storeId,
        event.eventType,
        event.eventId,
        JSON.stringify(event),
      ],
    );
    if (!inserted.rows[0]) {
      await client.query("commit");
      return { duplicate: true, applied: false };
    }

    if (!status) {
      await client.query("commit");
      return { duplicate: false, applied: false };
    }
    if (!orderId) {
      throw new Error("Subscription webhook is missing data.orderId.");
    }

    let userId = declaredUserId;
    if (!userId) {
      const existing = await client.query<{ user_id: string }>(
        `select user_id
         from public.waffo_subscriptions
         where environment = $1 and store_id = $2 and order_id = $3`,
        [environment, storeId, orderId],
      );
      userId = existing.rows[0]?.user_id ?? null;
    }
    if (!userId) {
      throw new Error(
        "Subscription webhook cannot be linked to a Supabase user.",
      );
    }

    await client.query(
      `insert into public.profiles (id, display_name)
       values ($1, $2)
       on conflict (id) do nothing`,
      [userId, "Waffo customer"],
    );

    const productId =
      stringValue(data.productId) ??
      getProMonthlyProductId(environment);
    const periodStart = dateValue(data.currentPeriodStart);
    const periodEnd = dateValue(data.currentPeriodEnd);
    const canceledAt = dateValue(data.canceledAt);
    await client.query(
      `insert into public.waffo_subscriptions (
         user_id, environment, store_id, product_id, order_id, status,
         buyer_email, current_period_start, current_period_end,
         cancel_at_period_end, canceled_at
       ) values (
         $1, $2, $3, $4, $5, $6,
         $7, $8, $9, $10, $11
       )
       on conflict (environment, store_id, order_id) do update
       set user_id = excluded.user_id,
           product_id = coalesce(excluded.product_id, waffo_subscriptions.product_id),
           status = excluded.status,
           buyer_email = coalesce(excluded.buyer_email, waffo_subscriptions.buyer_email),
           current_period_start = coalesce(excluded.current_period_start, waffo_subscriptions.current_period_start),
           current_period_end = coalesce(excluded.current_period_end, waffo_subscriptions.current_period_end),
           cancel_at_period_end = excluded.cancel_at_period_end,
           canceled_at = coalesce(excluded.canceled_at, waffo_subscriptions.canceled_at),
           updated_at = now()`,
      [
        userId,
        environment,
        storeId,
        productId,
        orderId,
        status,
        stringValue(data.buyerEmail),
        periodStart,
        periodEnd,
        status === "canceling",
        canceledAt,
      ],
    );

    await client.query(
      `update public.profiles
       set plan = case
         when exists (
           select 1
           from public.waffo_subscriptions
           where user_id = $1
             and environment = $2
             and (
               status in ('active', 'trialing')
               or (
                 status = 'canceling'
                 and (current_period_end is null or current_period_end > now())
               )
             )
         ) then 'pro'
         else 'free'
       end,
       updated_at = now()
       where id = $1`,
      [userId, environment],
    );

    await client.query("commit");
    return { duplicate: false, applied: true };
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}
