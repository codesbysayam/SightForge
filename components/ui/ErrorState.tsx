'use client';

import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

export interface ErrorStateProps {
  title: string;
  message: string;
  detail?: string;
  retryLabel?: string;
  onRetry?: () => void;
  className?: string;
}

export function ErrorState({
  title,
  message,
  detail,
  retryLabel = 'Retry',
  onRetry,
  className = '',
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-[9.87px] bg-[#DF6C4F]/14 border border-[#DF6C4F]/45 text-xs text-[#F4F4ED] ${className}`.trim()}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <AlertTriangle size={16} className="shrink-0 mt-0.5 text-[#DF6C4F]" />
        <div className="space-y-0.5 min-w-0">
          <div className="font-semibold text-[#F4F4ED]">{title}</div>
          <p className="text-[11px] text-[#DDE1D2] leading-relaxed break-words">{message}</p>
          {detail && <p className="text-[11px] text-[#ECD06F]">{detail}</p>}
        </div>
      </div>

      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="sf-button sf-button--danger min-h-[36px] px-3.5 py-1.5 text-xs shrink-0"
        >
          <RefreshCw size={13} />
          <span>{retryLabel}</span>
        </button>
      )}
    </div>
  );
}
