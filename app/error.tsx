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
    <main className="min-h-screen flex items-center justify-center p-6 bg-[#282C20] text-[#F4F4ED]">
      <div
        role="alert"
        className="w-full max-w-md rounded-[9.87px] bg-[#323728] border border-[rgba(244,244,237,0.16)] p-6 text-center space-y-4"
      >
        <div className="mx-auto w-11 h-11 rounded-[7.2px] bg-[#DF6C4F]/20 border border-[#DF6C4F]/45 flex items-center justify-center text-[#FF9B82]">
          <AlertTriangle size={20} />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-base font-bold text-[#F4F4ED]">
            SIGHTFORGE encountered a runtime error
          </h1>
          <p className="text-xs text-[#DDE1D2] leading-relaxed break-words">
            {error.message || 'An unexpected error interrupted this view.'}
          </p>
        </div>
        <div className="flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[7.2px] bg-[#D2FF00] hover:bg-[#BFEA1A] text-[#282C20] font-bold text-xs transition-colors cursor-pointer"
          >
            <RefreshCw size={14} />
            <span>Recover Workspace</span>
          </button>
        </div>
      </div>
    </main>
  );
}
