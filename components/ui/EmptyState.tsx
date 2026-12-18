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
        <div className="w-10 h-10 rounded-full bg-[#F0F2ED] border border-[#DCE1D9] mx-auto flex items-center justify-center text-[#788178]">
          {icon}
        </div>
      )}
      <div className="space-y-1">
        <p className="text-sm font-bold text-[#1D241E]">{title}</p>
        <p className="text-xs text-[#586258] max-w-md mx-auto leading-relaxed">{description}</p>
      </div>
      {action && <div className="pt-2 flex justify-center">{action}</div>}
    </div>
  );
}
