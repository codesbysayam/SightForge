'use client';

import React from 'react';

export interface PanelProps extends React.HTMLAttributes<HTMLDivElement> {
  interactive?: boolean;
  overflowHidden?: boolean;
}

export function Panel({
  interactive = false,
  overflowHidden = true,
  className = '',
  children,
  ...rest
}: PanelProps) {
  return (
    <div
      className={`sf-panel ${interactive ? 'sf-panel--interactive' : ''} ${
        overflowHidden ? 'overflow-hidden' : ''
      } ${className}`.trim()}
      {...rest}
    >
      {children}
    </div>
  );
}

export interface PanelHeaderProps {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}

export function PanelHeader({
  title,
  subtitle,
  icon,
  actions,
  className = '',
}: PanelHeaderProps) {
  return (
    <div className={`sf-panel__header flex-wrap ${className}`.trim()}>
      <div className="flex items-start gap-2.5 min-w-0">
        {icon && <span className="shrink-0 mt-0.5">{icon}</span>}
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-[#F4F4ED] tracking-[-0.02em] leading-snug">
            {title}
          </h2>
          {subtitle && (
            <p className="text-xs text-[#B4B8A5] mt-0.5 leading-relaxed">{subtitle}</p>
          )}
        </div>
      </div>
      {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

export function PanelBody({
  className = '',
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return <div className={`sf-panel__body ${className}`.trim()}>{children}</div>;
}
