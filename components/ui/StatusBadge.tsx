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
    light: string;
    dark: string;
    tinted: string;
    dot: string;
    icon: React.ComponentType<{ size?: number; className?: string }>;
  }
> = {
  live: {
    light: 'text-[#245736]',
    dark: 'text-[#86EFAC]',
    tinted: 'bg-[#EDF6EF] border-[#397B50]/25 text-[#245736]',
    dot: 'bg-[#397B50]',
    icon: CheckCircle2,
  },
  standby: {
    light: 'text-[#586258]',
    dark: 'text-white/80',
    tinted: 'bg-[#F0F2ED] border-[#DCE1D9] text-[#586258]',
    dot: 'bg-[#788178]',
    icon: PauseCircle,
  },
  warning: {
    light: 'text-[#A66E12]',
    dark: 'text-[#F5CC2E]',
    tinted: 'bg-[#FFF8E3] border-[#E7B900]/40 text-[#855407]',
    dot: 'bg-[#E7B900]',
    icon: Loader2,
  },
  danger: {
    light: 'text-[#B94747]',
    dark: 'text-[#FDA4AF]',
    tinted: 'bg-[#FFF0F2] border-[#C85F78]/35 text-[#8F2D46]',
    dot: 'bg-[#B94747]',
    icon: ShieldAlert,
  },
  info: {
    light: 'text-[#2A4E73]',
    dark: 'text-[#93C5FD]',
    tinted: 'bg-[#EDF3F9] border-[#426E9C]/25 text-[#2A4E73]',
    dot: 'bg-[#426E9C]',
    icon: ImageIcon,
  },
  neutral: {
    light: 'text-[#586258]',
    dark: 'text-white/75',
    tinted: 'bg-[#F6F7F3] border-[#DCE1D9] text-[#586258]',
    dot: 'bg-[#788178]',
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
      : onDark
      ? palette.dark
      : palette.light;

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${containerStyle} ${className}`.trim()}
    >
      {useLiveDot && (
        <span aria-hidden="true" className={`w-1.5 h-1.5 rounded-full shrink-0 ${palette.dot}`} />
      )}
      {showIcon && (
        <Icon
          size={13}
          aria-hidden="true"
          className={`shrink-0 ${tone === 'warning' ? '' : ''}`}
        />
      )}
      <span>{label}</span>
    </span>
  );
}
