import { useEffect, useState } from "react";

export function useAnimatedPresence(open: boolean, duration = 180) {
  const [mounted, setMounted] = useState(open);

  useEffect(() => {
    if (open) {
      setMounted(true);
      return;
    }
    const timeout = window.setTimeout(() => setMounted(false), duration);
    return () => window.clearTimeout(timeout);
  }, [duration, open]);

  return { mounted, open };
}
