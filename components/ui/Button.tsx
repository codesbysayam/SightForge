'use client';

import React from 'react';
import { Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

export function Button({
  variant = 'secondary',
  size = 'md',
  loading = false,
  disabled,
  className = '',
  type = 'button',
  children,
  ...rest
}: ButtonProps) {
  const variantClass =
    variant === 'primary'
      ? 'sf-button--primary'
      : variant === 'danger'
      ? 'sf-button--danger'
      : variant === 'ghost'
      ? 'sf-button--ghost'
      : 'sf-button--secondary';

  const sizeClass =
    size === 'sm'
      ? 'min-h-[34px] px-3 py-1.5 text-xs'
      : size === 'lg'
      ? 'min-h-[44px] px-5 py-2.5 text-[14px]'
      : 'min-h-[40px] px-4 py-2 text-[13px]';

  const isDisabled = Boolean(disabled || loading);

  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={`sf-button ${variantClass} ${sizeClass} ${className}`.trim()}
      {...rest}
    >
      {loading && <Loader2 size={14} className="animate-spin shrink-0" aria-hidden="true" />}
      {children}
    </button>
  );
}
