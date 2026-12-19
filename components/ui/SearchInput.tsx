'use client';

import React from 'react';
import { Search, X } from 'lucide-react';

export interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
}

export function SearchInput({
  value,
  onChange,
  placeholder = 'Search...',
  ariaLabel,
  className = '',
}: SearchInputProps) {
  return (
    <div className={`relative ${className}`.trim()}>
      <Search
        size={14}
        aria-hidden="true"
        className="absolute left-3 top-1/2 -translate-y-1/2 text-[#B4B8A5] pointer-events-none"
      />
      <input
        type="text"
        value={value}
        aria-label={ariaLabel || placeholder}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="sf-input pl-9 pr-8 text-xs"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear search"
          className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-[6px] text-[#B4B8A5] hover:text-[#F4F4ED] hover:bg-[#3A402E] cursor-pointer transition-colors"
        >
          <X size={12} />
        </button>
      )}
    </div>
  );
}
