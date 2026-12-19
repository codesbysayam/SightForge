'use client';

import React from 'react';
import { Loader2 } from 'lucide-react';

export interface LoadingStateProps {
  label?: string;
  variant?: 'spinner' | 'skeleton';
  className?: string;
}

export function LoadingState({
  label = 'Loading workspace view...',
  variant = 'spinner',
  className = '',
}: LoadingStateProps) {
  if (variant === 'skeleton') {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-label={label}
        className={`space-y-5 ${className}`.trim()}
      >
        <div className="space-y-2">
          <div className="sf-skeleton h-3 w-36" />
          <div className="sf-skeleton h-8 w-64" />
          <div className="sf-skeleton h-4 w-96 max-w-full" />
        </div>
        <div className="sf-panel p-5 grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="sf-skeleton h-14 w-full" />
          <div className="sf-skeleton h-14 w-full" />
          <div className="sf-skeleton h-14 w-full" />
          <div className="sf-skeleton h-14 w-full" />
        </div>
        <div className="sf-panel p-6 space-y-3">
          <div className="sf-skeleton h-4 w-48" />
          <div className="sf-skeleton h-40 w-full" />
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className={`sf-panel p-10 flex items-center justify-center gap-2.5 text-xs font-medium text-[#CBD5E1] ${className}`.trim()}
    >
      <Loader2 size={15} className="text-[#3B82F6] animate-spin shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}
