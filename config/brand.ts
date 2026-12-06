import { APP_CONFIG } from './env';

export const BRAND = {
  name: APP_CONFIG.appName,
  shortName: APP_CONFIG.appName,
  motto: 'See. Track. Understand.',
  descriptor: 'Real-Time Computer Vision Platform',
  tagline: 'See. Track. Understand. · Multi-Camera Edge Vision',
  version: APP_CONFIG.appVersion,
  colors: {
    primary: '#E7B900',
    primaryDark: '#D4A800',
    primaryLight: '#FFF9E8',
    success: '#3F8F5B',
    successLight: '#EEF8F0',
    info: '#4D78A8',
    infoLight: '#EEF4FB',
    warning: '#E7B900',
    danger: '#D96B83',
    dangerLight: '#FFF0F3',
    background: '#F7F7F3',
    card: '#FFFFFF',
    textMain: '#1B1D1A',
    textMuted: '#747A73',
    border: '#D9DCD5',
    borderLight: '#ECEEEA',
  },
} as const;
