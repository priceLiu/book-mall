import {
  classifyGenerationUserFacingBucket,
  formatGenerationUserMessage,
} from "@private/generation-user-facing-error";
import { GatewayRequiredError } from "@/lib/gateway/book-gateway-link";
import {
  classifyGatewaySubmitError,
  isContentPolicySubmitMessage,
  isRateLimitSubmitMessage,
  isUpstreamBalanceMessage,
  isUpstreamFreeQuotaMessage,
  UPSTREAM_FREE_QUOTA_USER_ZH,
  UPSTREAM_RATE_LIMIT_USER_ZH,
} from "@/lib/gateway/gateway-submit-error-policy";

const CONTENT_POLICY_USER_ZH =
  "内容被模型安全策略拦截。请修改 Prompt、参考图或换用其它生图模型后重试（避免敏感、暴力、裸露等描述）。";

/** 电商生图（模特试衣 / 穿搭 / 分镜等经 generateEcomImage）· 面向用户的错误文案 */
export function formatEcomImageGenUserError(error: unknown): {
  message: string;
  status: number;
} {
  return formatEcomImageProcessingUserError(error);
}

/** 电商 AI 修图 / 表情包等 · 面向用户的错误文案（非 Gateway 原始英文） */
export function formatEcomImageProcessingUserError(error: unknown): {
  message: string;
  status: number;
} {
  if (error instanceof GatewayRequiredError) {
    return { message: error.message, status: error.httpStatus };
  }

  const raw = error instanceof Error ? error.message.trim() : String(error).trim();
  if (raw.includes("积分不足")) {
    return { message: raw, status: 402 };
  }

  if (isRateLimitSubmitMessage(raw)) {
    return { message: UPSTREAM_RATE_LIMIT_USER_ZH, status: 429 };
  }

  if (isContentPolicySubmitMessage(raw)) {
    return { message: CONTENT_POLICY_USER_ZH, status: 400 };
  }

  if (isUpstreamFreeQuotaMessage(raw)) {
    return { message: UPSTREAM_FREE_QUOTA_USER_ZH, status: 402 };
  }

  if (isUpstreamBalanceMessage(raw)) {
    return {
      message:
        "厂商账户欠费或余额不足。请在 Gateway 控制台为对应凭证充值后重试，或更换其它已绑定模型/凭证。",
      status: 402,
    };
  }

  const classified = classifyGatewaySubmitError(error);

  if (classified.failCode === "CONTENT_POLICY") {
    return { message: CONTENT_POLICY_USER_ZH, status: 400 };
  }

  if (
    classified.userHintZh &&
    classified.failCode !== "UPSTREAM_SUBMIT_FAILED" &&
    classified.failCode !== "UNKNOWN"
  ) {
    const status =
      classified.failCode === "UPSTREAM_INSUFFICIENT_BALANCE"
        ? 402
        : classified.httpStatus && classified.httpStatus >= 400 && classified.httpStatus < 500
          ? classified.httpStatus
          : 500;
    return { message: classified.userHintZh, status };
  }

  if (raw.includes("余额") || raw.includes("Gateway Key 未绑定")) {
    return { message: raw, status: 402 };
  }

  if (raw.includes("Gateway")) {
    return { message: raw, status: 402 };
  }

  if (
    /Received undefined|first argument must be of type string or an instance of Buffer/i.test(
      raw,
    )
  ) {
    return {
      message: "选区或底图数据不完整，请重新框选/涂抹后再试",
      status: 400,
    };
  }

  if (
    /longer image size should less|Baseimage resolution|base image resolution/i.test(
      raw,
    )
  ) {
    return {
      message: "主体图最长边须小于 2048 像素，请换一张图后重试。",
      status: 400,
    };
  }

  if (/RGBA format|require RGBA|mode is RGB|modeconcept/i.test(raw)) {
    return {
      message: "主体图须为透明底 PNG（RGBA）。请上传已抠好的主体图后重试。",
      status: 400,
    };
  }

  if (/image resolution is invalid|largest length of image|smallest length of image/i.test(raw)) {
    return {
      message:
        "参考图尺寸或体积不符合要求（最短边须大于 150px、最长边小于 4096px，文件 5KB～5MB）。请换用更高清的模特/服装图，或先使用「头像生成全身图」。",
      status: 400,
    };
  }

  if (
    /upstream_fetch_failed|fetch failed|ECONNRESET|socket hang up|UND_ERR|failed to fetch/i.test(
      raw,
    )
  ) {
    return {
      message:
        "与主站或 Gateway 连接中断（upstream_fetch_failed）。请确认 book-mall 与 Gateway 已启动、MAIN_SITE_ORIGIN 配置正确后重试；批量出图可改为较小并发。",
      status: 502,
    };
  }

  if (/model not exist/i.test(raw)) {
    return {
      message:
        "扩图模型 image-out-painting 已下线。图片编辑已改用 Seedream 5.5（doubao-seedream-5-5）；若仍失败，请在 Gateway 确认火山方舟凭证已开通该模型。",
      status: 400,
    };
  }

  if (/下载参考图失败|下载图片失败|引用图读取失败/i.test(raw)) {
    return {
      message:
        "读取基准主形象或线稿失败（URL 不可达或已过期）。请重新生成并定稿第 1 步主形象，或重新上传线稿后再试。",
      status: 400,
    };
  }

  const failCode = classified.failCode;
  const bucket = classifyGenerationUserFacingBucket({
    failCode,
    failMessage: raw,
    httpStatus: classified.httpStatus,
  });
  if (bucket !== "VENDOR_INPUT") {
    return {
      message: formatGenerationUserMessage({
        failCode,
        failMessage: raw,
        httpStatus: classified.httpStatus,
      }),
      status: classified.httpStatus && classified.httpStatus >= 400 ? classified.httpStatus : 500,
    };
  }

  return { message: raw || "处理失败", status: 500 };
}
