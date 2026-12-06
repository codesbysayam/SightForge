'use client';

import React, { useEffect, useRef } from 'react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const loggedRef = useRef(false);

  useEffect(() => {
    if (process.env.NODE_ENV === 'development' && !loggedRef.current) {
      loggedRef.current = true;
      console.error('[SIGHTFORGE Global Error]', error.message);
    }
  }, [error]);

  return (
    <html lang="en">
      <body className="min-h-screen flex items-center justify-center p-6 bg-[#F7F7F3] text-[#1B1D1A] font-sans antialiased">
        <div
          role="alert"
          className="w-full max-w-md rounded-xl bg-white border border-[#D9DCD5] shadow-sm p-6 text-center space-y-4"
        >
          <h1 className="text-base font-bold text-[#1B1D1A]">
            SIGHTFORGE Global Recovery
          </h1>
          <p className="text-xs text-[#555B55] leading-relaxed break-words">
            {error.message || 'A critical error prevented SIGHTFORGE from rendering.'}
          </p>
          <button
            type="button"
            onClick={() => reset()}
            className="px-4 py-2 rounded-lg bg-[#E7B900] hover:bg-[#D4A800] text-[#111310] font-semibold text-xs transition-colors cursor-pointer"
          >
            Retry Application
          </button>
        </div>
      </body>
    </html>
  );
}
