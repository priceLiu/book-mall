import type { PlatformVendorBalanceRow } from "@/lib/gateway/platform-vendor-balance";

export function vendorBalanceFingerprint(vendor: string): string {
  return `book-mall|balance|${vendor}`;
}

export function vendorKeyFromBalanceFingerprint(fingerprint: string): string | null {
  const prefix = "book-mall|balance|";
  if (!fingerprint.startsWith(prefix)) return null;
  const vendor = fingerprint.slice(prefix.length).trim();
  return vendor || null;
}

export function vendorBalanceIsLow(row: Pick<PlatformVendorBalanceRow, "status" | "amount">): boolean {
  if (row.status === "pending" || row.status === "error") return false;
  return typeof row.amount === "number" && row.amount <= 0;
}

export function shouldResolveVendorBalanceIncident(
  fingerprint: string,
  vendors: Pick<PlatformVendorBalanceRow, "vendor" | "status" | "amount">[],
): boolean {
  const vendor = vendorKeyFromBalanceFingerprint(fingerprint);
  if (!vendor) return false;
  const row = vendors.find((item) => item.vendor === vendor);
  if (!row) return false;
  return !vendorBalanceIsLow(row);
}