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
      className={`inline-flex items-center gap-1 p-1 rounded-[7.2px] bg-[#282C20] border border-[rgba(244,244,237,0.16)] ${className}`.trim()}
    >
      {options.map((opt) => {
        const isActive = value === opt.key;
        return (
          <button
            key={opt.key}
            type="button"
            aria-pressed={isActive}
            onClick={() => onChange(opt.key)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[5.5px] text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
              isActive
                ? 'bg-[#D2FF00] text-[#282C20]'
                : 'text-[#DDE1D2] hover:text-[#F4F4ED] hover:bg-[#3A402E]'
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
