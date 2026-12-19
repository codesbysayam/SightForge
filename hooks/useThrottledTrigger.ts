'use client';

import type { Dispatch, SetStateAction } from 'react';
import { useCallback, useRef } from 'react';

/**
 * Cooldown guard for manual trigger counters (e.g., health rechecks or engine retries).
 * Prevents rapid clicks or burst state updates from firing repeated network/init calls.
 */
export function useThrottledTrigger(minGapMs = 2000) {
  const lastTriggeredRef = useRef<number>(0);

  return useCallback(
    (setter: Dispatch<SetStateAction<number>>) => {
      const now = Date.now();
      if (now - lastTriggeredRef.current < minGapMs) {
        return false;
      }
      lastTriggeredRef.current = now;
      setter((n) => n + 1);
      return true;
    },
    [minGapMs]
  );
}
