import React from 'react';
import Link from 'next/link';
import { ArrowLeft, Compass } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#0F141E] text-[#F8FAFC] font-sans flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-[12px] bg-[#171E2C] border border-[rgba(226,232,240,0.14)] p-6 text-center space-y-4 shadow-[0_10px_28px_-12px_rgba(2,6,23,0.55)]">
        <div className="mx-auto w-11 h-11 rounded-[8px] bg-[#1E2738] border border-[rgba(226,232,240,0.16)] flex items-center justify-center text-[#38BDF8]">
          <Compass size={20} />
        </div>
        <div className="space-y-1.5">
          <div className="text-[11px] font-mono font-semibold uppercase tracking-[0.06em] text-[#94A3B8]">
            Route 404
          </div>
          <h1 className="text-lg font-bold text-[#F8FAFC] tracking-[-0.02em]">
            Page not found
          </h1>
          <p className="text-xs text-[#CBD5E1] leading-relaxed">
            The requested SIGHTFORGE route does not exist. Return to the main monitoring workspace.
          </p>
        </div>
        <Link href="/" className="sf-button sf-button--primary">
          <ArrowLeft size={14} />
          <span>Return to workspace</span>
        </Link>
      </div>
    </div>
  );
}
