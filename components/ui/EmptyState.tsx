'use client';

import React from 'react';

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className = '',
}: EmptyStateProps) {
  return (
    <div className={`p-10 sm:p-12 text-center space-y-3 ${className}`.trim()}>
      {icon && (
        <div className="w-10 h-10 rounded-[8px] bg-[#131925] border border-[rgba(226,232,240,0.16)] mx-auto flex items-center justify-center text-[#38BDF8]">
          {icon}
        </div>
      )}
      <div className="space-y-1">
        <p className="text-sm font-bold text-[#F8FAFC]">{title}</p>
        <p className="text-xs text-[#94A3B8] max-w-md mx-auto leading-relaxed">{description}</p>
      </div>
      {action && <div className="pt-2 flex justify-center">{action}</div>}
    </div>
  );
}
