import { describe, expect, it } from "vitest";

import { classifyOpsFailure } from "@/lib/ops/ops-classify";

describe("ops-classify", () => {
  it("treats user credit failures as USER", () => {
    expect(classifyOpsFailure({ failMessage: "积分不足" })).toBe("USER");
    expect(classifyOpsFailure({ userFacingBucket: "USER_CREDITS" })).toBe("USER");
  });

  it("treats platform 5xx and prisma errors as SYSTEM", () => {
    expect(classifyOpsFailure({ failMessage: "Internal 500 prisma timeout" })).toBe("SYSTEM");
    expect(classifyOpsFailure({ source: "platform-error", failMessage: "boom" })).toBe("SYSTEM");
  });
});
