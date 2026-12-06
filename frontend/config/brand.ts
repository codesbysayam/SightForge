import { APP_CONFIG } from './env';

export const BRAND = {
  name: APP_CONFIG.appName,
  shortName: APP_CONFIG.appName,
  descriptor: 'Real-Time Computer Vision Platform',
  tagline: 'Intelligent Vision & Multi-Camera Edge Platform',
  version: APP_CONFIG.appVersion,
  colors: {
    primary: '#E7B900',      // Warm Industrial Amber
    primaryDark: '#D4A800',
    primaryLight: '#FFF9E8',
    success: '#3F8F5B',      // Forest Green
    successLight: '#EEF8F0',
    info: '#4D78A8',         // Slate Blue
    infoLight: '#F0F5FA',
    warning: '#E7B900',
    danger: '#D96B83',       // Soft Crimson
    dangerLight: '#FFF0F3',
    background: '#F7F7F3',   // Light Stone Gray
    card: '#FFFFFF',
    textMain: '#1B1D1A',     // Deep Charcoal
    textMuted: '#747A73',
    border: '#D9DCD5',
    borderLight: '#ECEEEA',
  }
};
