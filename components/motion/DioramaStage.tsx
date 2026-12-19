'use client';

import React from 'react';

interface DioramaStageProps {
  children: React.ReactNode;
  badge?: string;
  className?: string;
}

/**
 * Lightweight GPU-only preview frame container.
 * Uses pure CSS hover elevation instead of per-pixel mouse-tracking state loops.
 */
export default function DioramaStage({
  children,
  badge = 'Interactive Preview',
  className = '',
}: DioramaStageProps) {
  return (
    <div
      className={`group relative rounded-[12px] bg-[#171E2C] border border-[rgba(226,232,240,0.14)] p-4 sm:p-5 transition-transform duration-200 ease-out hover:-translate-y-0.5 ${className}`}
    >
      <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-[rgba(226,232,240,0.1)]">
        <span className="inline-flex items-center gap-2 text-[11px] font-mono font-semibold tracking-[0.04em] uppercase text-[#F59E0B]">
          <span className="w-2 h-2 rounded-full bg-[#F59E0B]" />
          {badge}
        </span>
        <span className="text-[11px] font-mono text-[#94A3B8]">
          16:9 Optical Stage
        </span>
      </div>

      {children}
    </div>
  );
}
