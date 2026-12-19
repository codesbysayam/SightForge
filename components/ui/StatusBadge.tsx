'use client';

import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Image as ImageIcon,
  Loader2,
  PauseCircle,
  ShieldAlert,
} from 'lucide-react';

export type StatusTone = 'live' | 'standby' | 'warning' | 'danger' | 'info' | 'neutral';

export interface StatusBadgeProps {
  label: string;
  tone?: StatusTone;
  variant?: 'inline' | 'tinted';
  showDot?: boolean;
  onDark?: boolean;
  className?: string;
}

const TONE_CONFIG: Record<
  StatusTone,
  {
    inline: string;
    tinted: string;
    dot: string;
    icon: React.ComponentType<{ size?: number; className?: string }>;
  }
> = {
  live: {
    inline: 'text-[#38BDF8]',
    tinted: 'bg-[#38BDF8]/14 border-[#38BDF8]/40 text-[#38BDF8]',
    dot: 'bg-[#38BDF8]',
    icon: CheckCircle2,
  },
  standby: {
    inline: 'text-[#CBD5E1]',
    tinted: 'bg-[#131925]/90 border-[rgba(226,232,240,0.16)] text-[#CBD5E1]',
    dot: 'bg-[#94A3B8]',
    icon: PauseCircle,
  },
  warning: {
    inline: 'text-[#F59E0B]',
    tinted: 'bg-[#F59E0B]/14 border-[#F59E0B]/40 text-[#F59E0B]',
    dot: 'bg-[#F59E0B]',
    icon: Loader2,
  },
  danger: {
    inline: 'text-[#FDA4AF]',
    tinted: 'bg-[#F43F5E]/15 border-[#F43F5E]/45 text-[#FDA4AF]',
    dot: 'bg-[#F43F5E]',
    icon: ShieldAlert,
  },
  info: {
    inline: 'text-[#60A5FA]',
    tinted: 'bg-[#3B82F6]/15 border-[#3B82F6]/40 text-[#93C5FD]',
    dot: 'bg-[#3B82F6]',
    icon: ImageIcon,
  },
  neutral: {
    inline: 'text-[#94A3B8]',
    tinted: 'bg-[#1E2738] border-[rgba(226,232,240,0.14)] text-[#CBD5E1]',
    dot: 'bg-[#94A3B8]',
    icon: AlertTriangle,
  },
};

export function StatusBadge({
  label,
  tone = 'neutral',
  variant = 'inline',
  showDot = true,
  onDark = false,
  className = '',
}: StatusBadgeProps) {
  const palette = TONE_CONFIG[tone];
  const Icon = palette.icon;
  const useLiveDot = showDot && tone === 'live';
  const showIcon = showDot && tone !== 'live';

  const containerStyle =
    variant === 'tinted' && !onDark
      ? `px-2.5 py-1 rounded-[8px] border ${palette.tinted}`
      : palette.inline;

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${containerStyle} ${className}`.trim()}
    >
      {useLiveDot && (
        <span aria-hidden="true" className={`w-1.5 h-1.5 rounded-full shrink-0 ${palette.dot}`} />
      )}
      {showIcon && <Icon size={13} aria-hidden="true" className="shrink-0" />}
      <span>{label}</span>
    </span>
  );
}
