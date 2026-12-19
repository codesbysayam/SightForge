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
      <body className="min-h-screen flex items-center justify-center p-6 bg-[#282C20] text-[#F4F4ED] font-sans antialiased">
        <div
          role="alert"
          className="w-full max-w-md rounded-[9.87px] bg-[#323728] border border-[rgba(244,244,237,0.16)] p-6 text-center space-y-4"
        >
          <h1 className="text-base font-bold text-[#F4F4ED]">
            SIGHTFORGE Global Recovery
          </h1>
          <p className="text-xs text-[#DDE1D2] leading-relaxed break-words">
            {error.message || 'A critical error prevented SIGHTFORGE from rendering.'}
          </p>
          <button
            type="button"
            onClick={() => reset()}
            className="px-4 py-2 rounded-[7.2px] bg-[#D2FF00] hover:bg-[#BFEA1A] text-[#282C20] font-bold text-xs transition-colors cursor-pointer"
          >
            Retry Application
          </button>
        </div>
      </body>
    </html>
  );
}
