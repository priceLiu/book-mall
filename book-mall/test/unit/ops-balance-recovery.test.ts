import { describe, expect, it } from "vitest";
import {
  shouldResolveVendorBalanceIncident,
  vendorBalanceFingerprint,
  vendorBalanceIsLow,
} from "@/lib/ops/ops-balance-recovery";

describe("ops vendor balance recovery", () => {
  it("marks only non-error vendors with amount <= 0 as low", () => {
    expect(vendorBalanceIsLow({ status: "ok", amount: 1002.83 })).toBe(false);
    expect(vendorBalanceIsLow({ status: "ok", amount: 0 })).toBe(true);
    expect(vendorBalanceIsLow({ status: "ok", amount: -0.01 })).toBe(true);
    expect(vendorBalanceIsLow({ status: "error", amount: 0 })).toBe(false);
    expect(vendorBalanceIsLow({ status: "pending", amount: 0 })).toBe(false);
  });

  it("resolves balance incidents when live vendor balance recovered", () => {
    const fp = vendorBalanceFingerprint("KIE");
    const vendors = [{ vendor: "KIE", status: "ok" as const, amount: 1002.83 }];
    expect(shouldResolveVendorBalanceIncident(fp, vendors)).toBe(true);
    expect(
      shouldResolveVendorBalanceIncident(vendorBalanceFingerprint("TOPAZ"), [
        { vendor: "TOPAZ", status: "ok", amount: 0 },
      ]),
    ).toBe(false);
  });
});