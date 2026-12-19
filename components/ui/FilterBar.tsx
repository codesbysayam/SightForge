'use client';

import React from 'react';

export interface FilterOption<T extends string> {
  key: T;
  label: string;
  icon?: React.ReactNode;
}

export interface FilterBarProps<T extends string> {
  ariaLabel: string;
  options: readonly FilterOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

export function FilterBar<T extends string>({
  ariaLabel,
  options,
  value,
  onChange,
  className = '',
}: FilterBarProps<T>) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={`inline-flex items-center gap-1 p-1 rounded-[8px] bg-[#131925] border border-[rgba(226,232,240,0.14)] ${className}`.trim()}
    >
      {options.map((opt) => {
        const isActive = value === opt.key;
        return (
          <button
            key={opt.key}
            type="button"
            aria-pressed={isActive}
            onClick={() => onChange(opt.key)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isActive
                ? 'bg-[#3B82F6] text-white'
                : 'text-[#CBD5E1] hover:text-[#F8FAFC] hover:bg-[#1E2738]'
            }`}
          >
            {opt.icon}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
