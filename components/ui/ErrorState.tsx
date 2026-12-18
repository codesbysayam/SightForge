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
      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-[14px] bg-[#FFF0F2] border border-[#C85F78]/45 text-xs text-[#8F2D46] ${className}`.trim()}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <AlertTriangle size={16} className="shrink-0 mt-0.5 text-[#B94747]" />
        <div className="space-y-0.5 min-w-0">
          <div className="font-semibold text-[#1D241E]">{title}</div>
          <p className="text-[11px] leading-relaxed break-words">{message}</p>
          {detail && <p className="text-[11px] text-[#8F2D46]/85">{detail}</p>}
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
