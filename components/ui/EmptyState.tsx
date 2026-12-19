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
        <div className="w-10 h-10 rounded-[7.2px] bg-[#282C20] border border-[rgba(244,244,237,0.16)] mx-auto flex items-center justify-center text-[#ECD06F]">
          {icon}
        </div>
      )}
      <div className="space-y-1">
        <p className="text-sm font-bold text-[#F4F4ED]">{title}</p>
        <p className="text-xs text-[#B4B8A5] max-w-md mx-auto leading-relaxed">{description}</p>
      </div>
      {action && <div className="pt-2 flex justify-center">{action}</div>}
    </div>
  );
}
