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
    inline: 'text-[#D2FF00]',
    tinted: 'bg-[#D2FF00]/12 border-[#D2FF00]/40 text-[#D2FF00]',
    dot: 'bg-[#D2FF00]',
    icon: CheckCircle2,
  },
  standby: {
    inline: 'text-[#DDE1D2]',
    tinted: 'bg-[#282C20]/80 border-[rgba(244,244,237,0.16)] text-[#DDE1D2]',
    dot: 'bg-[#B4B8A5]',
    icon: PauseCircle,
  },
  warning: {
    inline: 'text-[#ECD06F]',
    tinted: 'bg-[#ECD06F]/14 border-[#ECD06F]/40 text-[#ECD06F]',
    dot: 'bg-[#ECD06F]',
    icon: Loader2,
  },
  danger: {
    inline: 'text-[#FF9B82]',
    tinted: 'bg-[#DF6C4F]/16 border-[#DF6C4F]/45 text-[#FF9B82]',
    dot: 'bg-[#DF6C4F]',
    icon: ShieldAlert,
  },
  info: {
    inline: 'text-[#DDE1D2]',
    tinted: 'bg-[#B2C73A]/14 border-[#B2C73A]/35 text-[#DDE1D2]',
    dot: 'bg-[#B2C73A]',
    icon: ImageIcon,
  },
  neutral: {
    inline: 'text-[#B4B8A5]',
    tinted: 'bg-[#2F3426] border-[rgba(244,244,237,0.14)] text-[#DDE1D2]',
    dot: 'bg-[#B4B8A5]',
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
      ? `px-2.5 py-1 rounded-[7.2px] border ${palette.tinted}`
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
