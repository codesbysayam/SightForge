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
    primaryDark: '#D4A900',
    primaryLight: '#FFF8E3',
    success: '#397B50',
    successLight: '#EDF6EF',
    info: '#426E9C',
    infoLight: '#EDF3F9',
    warning: '#A66E12',
    danger: '#B94747',
    dangerLight: '#FFF0F2',
    pink: '#C85F78',
    background: '#F6F7F3',
    card: '#FFFFFF',
    textMain: '#1D241E',
    textMuted: '#788178',
    border: '#DCE1D9',
    borderLight: '#EAECE6',
  },
} as const;
