import { useCallback, useEffect, useState } from "react";

/** 与 image-editor 抠图/消除一致的模拟进度（真实 API 无流式进度时渐近 92%） */
export function useImageEditorSimulatedProgress(active: boolean) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!active) {
      setProgress(0);
      return;
    }
    setProgress(8);
    const timer = window.setInterval(() => {
      setProgress((value) =>
        value >= 92 ? value : value + Math.max(1, Math.round((92 - value) * 0.12)),
      );
    }, 450);
    return () => window.clearInterval(timer);
  }, [active]);

  const markComplete = useCallback(() => setProgress(100), []);

  return { progress, markComplete };
}