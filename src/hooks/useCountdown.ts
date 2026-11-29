import { useCallback, useEffect, useState } from 'react';

// 429 冷却倒计时（守则 6.2：禁止立即重试，必须展示秒数）。
export function useCountdown() {
  const [remaining, setRemaining] = useState(0);

  useEffect(() => {
    if (remaining <= 0) return;
    const timer = window.setTimeout(() => {
      setRemaining((value) => Math.max(0, value - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [remaining]);

  const start = useCallback((seconds: number) => {
    setRemaining(Math.max(0, Math.floor(seconds)));
  }, []);

  const stop = useCallback(() => setRemaining(0), []);

  return { remaining, start, stop, isCounting: remaining > 0 };
}
