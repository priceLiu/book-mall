"use client";

import { useEffect } from "react";

export function WorkbenchOpenClient({ targetUrl }: { targetUrl: string }) {
  useEffect(() => {
    window.location.replace(targetUrl);
  }, [targetUrl]);

  return (
    <main className="mx-auto max-w-lg px-4 py-16 text-sm">
      <h1 className="mb-2 text-lg font-semibold">正在返回 XXAI</h1>
      <p>登录已完成，请回到 XXAI 窗口。若没有自动跳转，可关闭本页。</p>
    </main>
  );
}