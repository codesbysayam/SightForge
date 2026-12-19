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
      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-[12px] bg-[#F43F5E]/14 border border-[#F43F5E]/40 text-xs text-[#F8FAFC] ${className}`.trim()}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <AlertTriangle size={16} className="shrink-0 mt-0.5 text-[#F43F5E]" />
        <div className="space-y-0.5 min-w-0">
          <div className="font-semibold text-[#F8FAFC]">{title}</div>
          <p className="text-[11px] text-[#CBD5E1] leading-relaxed break-words">{message}</p>
          {detail && <p className="text-[11px] text-[#F59E0B]">{detail}</p>}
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
