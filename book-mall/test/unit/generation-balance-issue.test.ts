import { describe, expect, it } from "vitest";

import {
  aggregateGenerationBalanceIssues,
  classifyGenerationBalanceIssue,
  visibleGenerationBalanceVendors,
} from "@/lib/generation/generation-balance-issue";

describe("classifyGenerationBalanceIssue", () => {
  it("splits user credits from vendor balance", () => {
    expect(
      classifyGenerationBalanceIssue({
        failCode: "INSUFFICIENT_CREDITS",
        failMessage: "积分不足：余额 0，需要 10",
      }),
    ).toEqual({ kind: "USER_CREDITS" });

    expect(
      classifyGenerationBalanceIssue({
        failCode: "UPSTREAM_INSUFFICIENT_BALANCE",
        failMessage: "KIE 余额不足，请登录 kie.ai 充值后重试",
        providerKind: "KIE",
      }),
    ).toEqual({ kind: "VENDOR_BALANCE", vendor: "KIE" });
  });

  it("maps Bailian / DashScope to 百炼 and Hunyuan to 腾讯", () => {
    expect(
      classifyGenerationBalanceIssue({
        failCode: "UPSTREAM_INSUFFICIENT_BALANCE",
        failMessage: "Account overdue, 余额不足",
        providerKind: "DASHSCOPE",
      }),
    ).toEqual({ kind: "VENDOR_BALANCE", vendor: "BAILIAN" });

    expect(
      classifyGenerationBalanceIssue({
        failCode: "PROVIDER_QUOTA_EXCEEDED",
        failMessage:
          "混元生3D 资源不足：并发任务已满或账户积分/配额用尽。请稍后再试，或登录腾讯云混元控制台查看进行中的任务与余额。",
        providerKind: "HUNYUAN",
      }),
    ).toEqual({ kind: "VENDOR_BALANCE", vendor: "HUNYUAN" });
  });

  it("does not treat prisma mislabeled credits as a balance issue", () => {
    expect(
      classifyGenerationBalanceIssue({
        failCode: "INSUFFICIENT_CREDITS",
        failMessage: "Transaction already closed",
      }),
    ).toBeNull();
  });
});

describe("aggregateGenerationBalanceIssues", () => {
  it("counts user credits and vendors separately", () => {
    const stats = aggregateGenerationBalanceIssues([
      {
        failCode: "INSUFFICIENT_CREDITS",
        failMessage: "积分不足：余额 1，需要 8",
      },
      {
        failCode: "UPSTREAM_INSUFFICIENT_BALANCE",
        failMessage: "KIE 余额不足",
        providerKind: "KIE",
      },
      {
        failCode: "UPSTREAM_INSUFFICIENT_BALANCE",
        failMessage: "百炼 余额不足",
        providerKind: "BAILIAN",
      },
      {
        failCode: "CONTENT_POLICY",
        failMessage: "flagged as sensitive",
      },
    ]);
    expect(stats.total).toBe(3);
    expect(stats.userCredits).toBe(1);
    expect(stats.vendorTotal).toBe(2);
    expect(stats.vendors.find((v) => v.vendor === "KIE")?.count).toBe(1);
    expect(stats.vendors.find((v) => v.vendor === "BAILIAN")?.count).toBe(1);
    expect(visibleGenerationBalanceVendors(stats).map((v) => v.vendor)).toEqual([
      "KIE",
      "BAILIAN",
      "HUNYUAN",
      "VOLCENGINE",
    ]);
  });
});
