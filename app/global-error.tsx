'use client';

import React, { useEffect } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[SIGHTFORGE] Global layout error:', error);
  }, [error]);

  return (
    <html lang="en">
      <body className="min-h-screen bg-[#0F141E] text-[#F8FAFC] font-sans flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-[12px] bg-[#171E2C] border border-[rgba(226,232,240,0.14)] p-6 text-center space-y-4 shadow-[0_10px_28px_-12px_rgba(2,6,23,0.55)]">
          <div className="mx-auto w-11 h-11 rounded-[8px] bg-[#F43F5E]/15 border border-[#F43F5E]/40 flex items-center justify-center text-[#FDA4AF]">
            <AlertTriangle size={20} />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-lg font-bold text-[#F8FAFC] tracking-[-0.02em]">
              Application recovery required
            </h1>
            <p className="text-xs text-[#CBD5E1] leading-relaxed break-words">
              {error?.message || 'A root layout exception occurred.'}
            </p>
          </div>
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 rounded-[8px] bg-[#3B82F6] hover:bg-[#2563EB] text-white font-semibold text-xs cursor-pointer transition-colors"
          >
            <RotateCcw size={14} />
            <span>Reload application</span>
          </button>
        </div>
      </body>
    </html>
  );
}
