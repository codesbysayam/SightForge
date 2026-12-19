import { APP_CONFIG } from './env';

export const BRAND = {
  name: APP_CONFIG.appName,
  shortName: APP_CONFIG.appName,
  motto: 'See. Track. Understand.',
  descriptor: 'Real-Time Computer Vision Platform',
  tagline: 'See. Track. Understand. · Multi-Camera Edge Vision',
  version: APP_CONFIG.appVersion,
  colors: {
    primary: '#3B82F6',
    primaryDark: '#2563EB',
    primaryLight: 'rgba(59, 130, 246, 0.14)',
    success: '#38BDF8',
    successLight: 'rgba(56, 189, 248, 0.14)',
    info: '#3B82F6',
    infoLight: 'rgba(59, 130, 246, 0.14)',
    warning: '#F59E0B',
    danger: '#F43F5E',
    dangerLight: 'rgba(244, 63, 94, 0.15)',
    rose: '#FDA4AF',
    background: '#0F141E',
    card: '#171E2C',
    textMain: '#F8FAFC',
    textMuted: '#94A3B8',
    border: 'rgba(226, 232, 240, 0.14)',
    borderLight: 'rgba(226, 232, 240, 0.08)',
  },
} as const;
