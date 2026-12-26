export type WaffoEnvironment = "test" | "prod";

const DEFAULT_STORE_ID = "STO_3uqUvrhm9bdsQrTZNR0Wqj";
const DEFAULT_TEST_PRODUCT_ID = "PROD_6xbYTw30rLo3AIV5N9IaOC";

export class WaffoConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WaffoConfigurationError";
  }
}

export function getWaffoEnvironment(): WaffoEnvironment {
  return process.env.WAFFO_ENVIRONMENT === "prod" ? "prod" : "test";
}

export function getWaffoStoreId(): string {
  return process.env.WAFFO_STORE_ID?.trim() || DEFAULT_STORE_ID;
}

export function getProMonthlyProductId(
  environment = getWaffoEnvironment(),
): string {
  const configured = process.env.WAFFO_PRODUCT_PRO_MONTHLY?.trim();
  if (configured) return configured;
  if (environment === "test") return DEFAULT_TEST_PRODUCT_ID;
  throw new WaffoConfigurationError(
    "Production build is missing WAFFO_PRODUCT_PRO_MONTHLY.",
  );
}

export function getWaffoPrivateKey(): string {
  const direct = process.env.WAFFO_PRIVATE_KEY?.trim();
  if (direct) return direct.replace(/\\n/g, "\n");

  const encoded = process.env.WAFFO_PRIVATE_KEY_BASE64?.trim();
  if (encoded) {
    return Buffer.from(encoded, "base64").toString("utf8");
  }
  throw new WaffoConfigurationError(
    "WAFFO_PRIVATE_KEY is not configured in .env.local.",
  );
}

export function getWaffoCredentials() {
  const merchantId = process.env.WAFFO_MERCHANT_ID?.trim();
  if (!merchantId) {
    throw new WaffoConfigurationError(
      "WAFFO_MERCHANT_ID is not configured in .env.local.",
    );
  }
  return {
    merchantId,
    privateKey: getWaffoPrivateKey(),
  };
}

export function getWaffoBillingConfig() {
  const environment = getWaffoEnvironment();
  return {
    environment,
    storeId: getWaffoStoreId(),
    productId: getProMonthlyProductId(environment),
  };
}

export function isWaffoApiConfigured(): boolean {
  return Boolean(
    process.env.WAFFO_MERCHANT_ID?.trim() &&
      (process.env.WAFFO_PRIVATE_KEY?.trim() ||
        process.env.WAFFO_PRIVATE_KEY_BASE64?.trim()),
  );
}
