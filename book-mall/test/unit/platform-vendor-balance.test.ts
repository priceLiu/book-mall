import { describe, expect, it } from "vitest";

import {
  parseDeepseekBalance,
  parseElevenlabsBalance,
  parseKieCreditBalance,
  parseMinimaxBalance,
  parseMoonshotBalance,
  parseTopazBalance,
  parseWorldlabsBalance,
  pendingVendorBalanceRow,
  PLATFORM_VENDOR_BALANCE_ORDER,
  PLATFORM_VENDOR_BALANCE_PENDING,
} from "@/lib/gateway/platform-vendor-balance";

describe("platform vendor balance parsers", () => {
  it("parses KIE / DeepSeek / Kimi / MiniMax / World Labs / ElevenLabs / Topaz", () => {
    expect(parseKieCreditBalance({ code: 200, data: 2.83 })?.display).toBe(
      "2 积分",
    );
    expect(parseKieCreditBalance({ code: 200, data: 1002.83 })).toMatchObject({
      amount: 1002.83,
      display: "1,002 积分",
    });
    expect(parseKieCreditBalance({ code: 401, data: 1002.83 })).toBeNull();
    expect(
      parseDeepseekBalance({
        is_available: true,
        balance_infos: [{ currency: "CNY", total_balance: "1.91" }],
      })?.display,
    ).toBe("¥1.91");
    expect(
      parseMoonshotBalance({ data: { available_balance: 0 } })?.display,
    ).toBe("¥0");
    expect(
      parseMinimaxBalance({
        available_amount: "-0.01",
        owed_amount: "0.01",
      }),
    ).toMatchObject({ display: "¥-0.01", detail: "欠费 0.01" });
    expect(parseWorldlabsBalance({ remaining_credits: 2890 })?.display).toBe(
      "2,890 credits",
    );
    expect(
      parseElevenlabsBalance({
        tier: "free",
        character_count: 0,
        character_limit: 10000,
      })?.display,
    ).toBe("10,000 字符");
    expect(parseTopazBalance({ available_credits: 0 })?.display).toBe("0 credits");
  });

  it("marks Bailian / Tencent / Volcengine as 待接入", () => {
    expect([...PLATFORM_VENDOR_BALANCE_PENDING]).toEqual([
      "BAILIAN",
      "HUNYUAN",
      "VOLCENGINE",
    ]);
    expect(PLATFORM_VENDOR_BALANCE_ORDER).toHaveLength(10);
    expect(pendingVendorBalanceRow("BAILIAN").display).toBe("待接入");
    expect(pendingVendorBalanceRow("HUNYUAN").display).toBe("待接入");
    expect(pendingVendorBalanceRow("VOLCENGINE").display).toBe("待接入");
  });
});
