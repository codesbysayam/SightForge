import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-plus-jakarta',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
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
  themeColor: '#F6F7F3',
  colorScheme: 'light',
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
      <body className="font-sans bg-[#F6F7F3] text-[#1D241E] min-h-screen antialiased selection:bg-[#FFF8E3] selection:text-[#1D241E]">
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
