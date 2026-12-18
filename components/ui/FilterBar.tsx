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
      className={`inline-flex items-center gap-1 p-1 rounded-[10px] bg-[#F0F2ED] border border-[#DCE1D9] ${className}`.trim()}
    >
      {options.map((opt) => {
        const isActive = value === opt.key;
        return (
          <button
            key={opt.key}
            type="button"
            aria-pressed={isActive}
            onClick={() => onChange(opt.key)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[7px] text-xs font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer ${
              isActive
                ? 'bg-white text-[#1D241E] font-semibold shadow-2xs'
                : 'text-[#586258] hover:text-[#1D241E]'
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
