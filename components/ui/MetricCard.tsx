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
  default: 'text-[#F8FAFC]',
  green: 'text-[#38BDF8]',
  blue: 'text-[#60A5FA]',
  warning: 'text-[#F59E0B]',
  danger: 'text-[#FDA4AF]',
};

export function MetricCard({
  label,
  value,
  caption,
  valueTone = 'default',
  className = '',
}: MetricCardProps) {
  return (
    <div className={`bg-[#171E2C] p-4 sm:p-5 space-y-1.5 min-w-0 ${className}`.trim()}>
      <div className="text-xs font-medium text-[#94A3B8] truncate">{label}</div>
      <div
        className={`sf-kpi-lg text-[24px] sm:text-[28px] truncate ${VALUE_TONE_CLASS[valueTone]}`}
      >
        {value}
      </div>
      {caption && <div className="text-[11px] text-[#CBD5E1]/80 truncate">{caption}</div>}
    </div>
  );
}
