import { WaffoPancake } from "@waffo/pancake-ts";
import {
  getWaffoCredentials,
  getWaffoEnvironment,
  isWaffoApiConfigured,
  WaffoConfigurationError,
} from "@/lib/waffo/config";

let cachedClient: WaffoPancake | null = null;
let cachedSignature = "";

export function getWaffoClient(): WaffoPancake {
  if (!isWaffoApiConfigured()) {
    throw new WaffoConfigurationError(
      "Waffo API credentials are not configured.",
    );
  }
  const credentials = getWaffoCredentials();
  const environment = getWaffoEnvironment();
  const signature = `${credentials.merchantId}:${environment}:${credentials.privateKey.length}`;
  if (!cachedClient || cachedSignature !== signature) {
    cachedClient = new WaffoPancake({
      ...credentials,
      environment,
    });
    cachedSignature = signature;
  }
  return cachedClient;
}
