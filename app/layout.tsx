import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';

const plusJakartaSans = localFont({
  src: './fonts/plus-jakarta-sans-latin.woff2',
  weight: '400 800',
  style: 'normal',
  variable: '--font-plus-jakarta',
  display: 'swap',
  fallback: ['system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
});

const jetbrainsMono = localFont({
  src: './fonts/jetbrains-mono-latin.woff2',
  weight: '400 700',
  style: 'normal',
  variable: '--font-jetbrains-mono',
  display: 'swap',
  fallback: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace'],
});

const siteUrl = (
  process.env.APP_URL ||
  process.env.NEXT_PUBLIC_APP_URL ||
  'https://sightforge.app'
).replace(/\/$/, '');

const pageTitle = 'SIGHTFORGE | Real-Time Computer Vision & Edge Tracking';
const pageDescription =
  'See. Track. Understand. Monitor live camera feeds with browser-local COCO-SSD detection, real-time threshold tuning, and optional YOLOv8 edge backend support.';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: pageTitle,
    template: '%s | SIGHTFORGE',
  },
  description: pageDescription,
  applicationName: 'SIGHTFORGE',
  keywords: [
    'computer vision',
    'real-time object detection',
    'multi-camera monitoring',
    'edge AI',
    'TensorFlow.js',
    'COCO-SSD',
    'YOLOv8',
    'person tracking',
  ],
  openGraph: {
    type: 'website',
    siteName: 'SIGHTFORGE',
    title: pageTitle,
    description: pageDescription,
    url: '/',
    images: [
      {
        url: '/assets/demo-workspace-frame.jpg',
        width: 1280,
        height: 720,
        alt: 'SIGHTFORGE real-time computer vision operations workspace',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: pageTitle,
    description: pageDescription,
    images: ['/assets/demo-workspace-frame.jpg'],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  themeColor: '#282C20',
  colorScheme: 'dark',
};

const softwareApplicationSchema = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'SIGHTFORGE',
  applicationCategory: 'DeveloperApplication',
  operatingSystem: 'Web, Linux, Docker',
  description: pageDescription,
  softwareVersion: '1.0.0',
  featureList: [
    'Browser-local COCO-SSD person detection with WebGL and CPU fallback',
    'Per-camera greedy IoU tracking and atomic frame state management',
    'Real-time confidence and IoU threshold tuning',
    'Optional FastAPI YOLOv8 and ByteTrack RTSP backend integration',
  ],
  offers: {
    '@type': 'Offer',
    price: '0',
    priceCurrency: 'USD',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${plusJakartaSans.variable} ${jetbrainsMono.variable}`}
    >
      <body className="font-sans bg-[#282C20] text-[#F4F4ED] min-h-screen antialiased selection:bg-[#D2FF00] selection:text-[#282C20]">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(softwareApplicationSchema).replace(/</g, '\\u003c'),
          }}
        />
        {children}
      </body>
    </html>
  );
}
