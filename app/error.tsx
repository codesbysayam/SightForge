'use client';

import React, { useEffect, useRef } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

export default function RouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const loggedRef = useRef<string | null>(null);

  useEffect(() => {
    const key = `${error.name}:${error.message}`;
    if (process.env.NODE_ENV === 'development' && loggedRef.current !== key) {
      loggedRef.current = key;
      console.error('[SIGHTFORGE Route Error]', error.message);
    }
  }, [error]);

  return (
    <main className="min-h-screen flex items-center justify-center p-6 bg-[#F7F7F3] text-[#1B1D1A]">
      <div
        role="alert"
        className="w-full max-w-md rounded-xl bg-white border border-[#D9DCD5] shadow-sm p-6 text-center space-y-4"
      >
        <div className="mx-auto w-11 h-11 rounded-full bg-[#FFF0F3] border border-[#FDA4AF] flex items-center justify-center text-[#9F1239]">
          <AlertTriangle size={20} />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-base font-bold text-[#1B1D1A]">
            SIGHTFORGE encountered a runtime error
          </h1>
          <p className="text-xs text-[#555B55] leading-relaxed break-words">
            {error.message || 'An unexpected error interrupted this view.'}
          </p>
        </div>
        <div className="flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#E7B900] hover:bg-[#D4A800] text-[#111310] font-semibold text-xs transition-colors cursor-pointer"
          >
            <RefreshCw size={14} />
            <span>Recover Workspace</span>
          </button>
        </div>
      </div>
    </main>
  );
}
