import { formatEcomTransportError } from "@/lib/ecom-book-fetch";

const USER_FACING_MARKERS = [
  "模型厂商排队中",
  "积分不足",
  "积分不能抵扣",
  "安全策略",
  "Gateway Key",
  "免费额度",
  "厂商账户欠费",
  "请先登录",
] as const;

/** 图片处理 API 失败 · 优先展示服务端已格式化的中文文案 */
export function messageFromImageProcessingError(error: unknown): string {
  const raw = (error instanceof Error ? error.message : String(error)).trim();
  if (!raw) return "请稍后重试";

  if (USER_FACING_MARKERS.some((m) => raw.includes(m))) {
    return raw;
  }

  if (/^请求失败 \(\d+\)(?::\s*)?$/i.test(raw)) {
    return "请稍后重试";
  }

  return formatEcomTransportError(error);
}