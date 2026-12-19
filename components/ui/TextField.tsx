'use client';

import React from 'react';

export interface TextFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
  containerClassName?: string;
}

export function TextField({
  label,
  hint,
  error,
  id,
  className = '',
  containerClassName = '',
  ...rest
}: TextFieldProps) {
  const inputId = id || (label ? `sf-field-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined);

  return (
    <div className={`space-y-1.5 ${containerClassName}`.trim()}>
      {label && (
        <label
          htmlFor={inputId}
          className="block text-xs font-semibold text-[#F8FAFC]"
        >
          {label}
        </label>
      )}
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        className={`sf-input ${error ? 'border-[#F43F5E] focus:border-[#F43F5E]' : ''} ${className}`.trim()}
        {...rest}
      />
      {error ? (
        <p className="text-[11px] font-medium text-[#FDA4AF]">{error}</p>
      ) : hint ? (
        <p className="text-[11px] text-[#94A3B8]">{hint}</p>
      ) : null}
    </div>
  );
}

export interface SelectFieldProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  hint?: string;
  containerClassName?: string;
}

export function SelectField({
  label,
  hint,
  id,
  className = '',
  containerClassName = '',
  children,
  ...rest
}: SelectFieldProps) {
  const selectId = id || (label ? `sf-select-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined);

  return (
    <div className={`space-y-1.5 ${containerClassName}`.trim()}>
      {label && (
        <label
          htmlFor={selectId}
          className="block text-xs font-semibold text-[#F8FAFC]"
        >
          {label}
        </label>
      )}
      <select
        id={selectId}
        className={`sf-select cursor-pointer ${className}`.trim()}
        {...rest}
      >
        {children}
      </select>
      {hint && <p className="text-[11px] text-[#94A3B8]">{hint}</p>}
    </div>
  );
}
