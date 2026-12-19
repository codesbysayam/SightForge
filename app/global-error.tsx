'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, RefreshCw, RotateCcw } from 'lucide-react';

const RETRY_COOLDOWN_MS = 2000;

function isRateLimitError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes('rate exceeded') ||
    lower.includes('rate limit') ||
    lower.includes('429') ||
    lower.includes('quota')
  );
}

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const loggedRef = useRef<string | null>(null);
  const lastActionAtRef = useRef<number>(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isCoolingDown, setIsCoolingDown] = useState(false);

  const rawMessage = error?.message || 'A root layout exception occurred.';
  const isRateLimit = isRateLimitError(rawMessage);

  useEffect(() => {
    const key = `${error?.name || 'Error'}:${rawMessage}`;
    if (process.env.NODE_ENV === 'development' && loggedRef.current !== key) {
      loggedRef.current = key;
      console.error('[SIGHTFORGE Global Error]', rawMessage);
    }
  }, [error, rawMessage]);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const beginAction = useCallback((): boolean => {
    const now = Date.now();
    if (now - lastActionAtRef.current < RETRY_COOLDOWN_MS) {
      return false;
    }
    lastActionAtRef.current = now;
    setIsCoolingDown(true);
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      setIsCoolingDown(false);
    }, RETRY_COOLDOWN_MS);
    return true;
  }, []);

  const handleReset = useCallback(() => {
    if (!beginAction()) return;
    reset();
  }, [beginAction, reset]);

  const handleReload = useCallback(() => {
    if (!beginAction()) return;
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  }, [beginAction]);

  return (
    <html lang="en">
      <body className="min-h-screen bg-[#0F141E] text-[#F8FAFC] font-sans flex items-center justify-center p-6">
        <div
          role="alert"
          className="w-full max-w-md rounded-[12px] bg-[#171E2C] border border-[rgba(226,232,240,0.16)] p-6 text-center space-y-4 shadow-[0_10px_28px_-12px_rgba(2,6,23,0.55)]"
        >
          <div className="mx-auto w-11 h-11 rounded-[10px] bg-[#F43F5E]/15 border border-[#F43F5E]/40 flex items-center justify-center text-[#FDA4AF]">
            <AlertTriangle size={20} />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-base font-bold text-[#F8FAFC] tracking-[-0.02em]">
              {isRateLimit
                ? 'Applet request limit reached'
                : 'Application recovery required'}
            </h1>
            <p className="text-xs text-[#94A3B8] leading-relaxed break-words">
              {isRateLimit
                ? 'Too many requests were sent in a short window. Pause repeated retries for a short while, then try again or reload the page.'
                : rawMessage}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={handleReset}
              disabled={isCoolingDown}
              className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 rounded-[8px] bg-[#3B82F6] hover:bg-[#2563EB] disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold text-xs cursor-pointer transition-colors"
            >
              <RefreshCw size={14} />
              <span>Try again</span>
            </button>
            <button
              type="button"
              onClick={handleReload}
              disabled={isCoolingDown}
              className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 rounded-[8px] bg-[#1E2738] hover:bg-[#222C3F] disabled:opacity-50 disabled:cursor-not-allowed text-[#F8FAFC] border border-[rgba(226,232,240,0.16)] font-semibold text-xs cursor-pointer transition-colors"
            >
              <RotateCcw size={14} />
              <span>Reload page</span>
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
