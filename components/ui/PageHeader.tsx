'use client';

import React from 'react';

export interface PageHeaderProps {
  kicker?: string;
  indexLabel?: string;
  title: string;
  accentText?: string;
  description?: string;
  actions?: React.ReactNode;
}

export function PageHeader({
  kicker,
  indexLabel,
  title,
  accentText,
  description,
  actions,
}: PageHeaderProps) {
  const label = indexLabel ?? kicker;
  return (
    <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[rgba(226,232,240,0.1)]">
      <div className="space-y-1.5 min-w-0">
        {label && <p className="sf-kicker">{label}</p>}
        <h1 className="sf-h1">
          {title}
          {accentText && (
            <>
              {' '}
              <span className="sf-serif-accent font-normal text-[1.18em]">
                {accentText}
              </span>
            </>
          )}
        </h1>
        {description && (
          <p className="sf-body max-w-2xl leading-relaxed">{description}</p>
        )}
      </div>

      {actions && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>
      )}
    </header>
  );
}

export default PageHeader;
