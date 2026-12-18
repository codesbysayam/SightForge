'use client';

import React from 'react';

export interface MetricCardProps {
  label: string;
  value: React.ReactNode;
  caption?: string;
  valueTone?: 'default' | 'green' | 'blue' | 'warning' | 'danger';
  className?: string;
}

const VALUE_TONE_CLASS: Record<NonNullable<MetricCardProps['valueTone']>, string> = {
  default: 'text-[#1D241E]',
  green: 'text-[#245736]',
  blue: 'text-[#2A4E73]',
  warning: 'text-[#A66E12]',
  danger: 'text-[#B94747]',
};

export function MetricCard({
  label,
  value,
  caption,
  valueTone = 'default',
  className = '',
}: MetricCardProps) {
  return (
    <div className={`p-4 sm:p-5 space-y-1.5 min-w-0 ${className}`.trim()}>
      <div className="text-xs font-medium text-[#586258] truncate">{label}</div>
      <div className={`sf-kpi-lg text-[24px] sm:text-[28px] truncate ${VALUE_TONE_CLASS[valueTone]}`}>
        {value}
      </div>
      {caption && <div className="text-[11px] text-[#788178] truncate">{caption}</div>}
    </div>
  );
}
