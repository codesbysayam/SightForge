'use client';

import React from 'react';

export interface PageHeaderProps {
  kicker: string;
  title: string;
  description: string;
  actions?: React.ReactNode;
}

export function PageHeader({ kicker, title, description, actions }: PageHeaderProps) {
  return (
    <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-1">
      <div className="space-y-1.5 min-w-0">
        <div className="sf-kicker">{kicker}</div>
        <h1 className="sf-h1">{title}</h1>
        <p className="sf-body max-w-2xl">{description}</p>
      </div>

      {actions && (
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>
      )}
    </header>
  );
}
