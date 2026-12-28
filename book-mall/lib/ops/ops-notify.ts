const recent = new Map<string, number>();

export async function notifyOpsWecom(text: string, dedupeKey: string): Promise<{ sent: boolean; reason?: string }> {
  const webhook = process.env.OPS_WECOM_WEBHOOK?.trim() ?? "";
  if (!webhook) return { sent: false, reason: "未配置 OPS_WECOM_WEBHOOK" };
  const now = Date.now();
  const last = recent.get(dedupeKey) ?? 0;
  if (now - last < 30 * 60 * 1000) return { sent: false, reason: "去重窗口内已推送" };
  const res = await fetch(webhook, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ msgtype: "text", text: { content: text.slice(0, 1800) } }),
  });
  if (!res.ok) return { sent: false, reason: `企业微信 HTTP ${res.status}` };
  recent.set(dedupeKey, now);
  return { sent: true };
}
