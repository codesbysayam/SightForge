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
  default: 'text-[#F4F4ED]',
  green: 'text-[#D2FF00]',
  blue: 'text-[#DDE1D2]',
  warning: 'text-[#ECD06F]',
  danger: 'text-[#FF9B82]',
};

export function MetricCard({
  label,
  value,
  caption,
  valueTone = 'default',
  className = '',
}: MetricCardProps) {
  return (
    <div className={`bg-[#323728] p-4 sm:p-5 space-y-1.5 min-w-0 ${className}`.trim()}>
      <div className="text-xs font-medium text-[#B4B8A5] truncate">{label}</div>
      <div
        className={`sf-kpi-lg text-[24px] sm:text-[28px] truncate ${VALUE_TONE_CLASS[valueTone]}`}
      >
        {value}
      </div>
      {caption && <div className="text-[11px] text-[#DDE1D2]/80 truncate">{caption}</div>}
    </div>
  );
}
