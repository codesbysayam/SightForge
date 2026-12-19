import type { Metadata, Viewport } from 'next';
import {
  Space_Grotesk,
  Instrument_Serif,
  Inter,
  JetBrains_Mono,
} from 'next/font/google';
import './globals.css';

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-space-grotesk',
  display: 'swap',
});

const instrumentSerif = Instrument_Serif({
  subsets: ['latin'],
  weight: ['400'],
  style: ['normal', 'italic'],
  variable: '--font-instrument-serif',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-inter',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

function resolveSiteUrl(): URL {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    process.env.APP_URL?.trim() ||
    'http://localhost:3000';
  try {
    return new URL(raw);
  } catch {
    return new URL('http://localhost:3000');
  }
}

const siteUrl = resolveSiteUrl();

export const metadata: Metadata = {
  metadataBase: siteUrl,
  title: {
    default: 'SIGHTFORGE | See. Track. Understand. — Edge Computer Vision Platform',
    template: '%s | SIGHTFORGE',
  },
  description:
    'Real-time edge computer vision platform for browser-local TensorFlow.js COCO-SSD person detection, isolated per-camera tracking, live webcam inference, and optional Python YOLOv8 + ByteTrack pipelines.',
  applicationName: 'SIGHTFORGE',
  keywords: [
    'computer vision',
    'real-time object detection',
    'COCO-SSD',
    'TensorFlow.js',
    'YOLOv8',
    'ByteTrack',
    'multi-camera tracking',
    'edge vision',
    'browser inference',
    'person tracking',
    'occupancy analytics',
  ],
  authors: [{ name: 'SIGHTFORGE' }],
  creator: 'SIGHTFORGE',
  publisher: 'SIGHTFORGE',
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-snippet': -1,
      'max-image-preview': 'large',
      'max-video-preview': -1,
    },
  },
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: '/',
    siteName: 'SIGHTFORGE',
    title: 'SIGHTFORGE | See. Track. Understand.',
    description:
      'Industrial real-time edge computer vision console with local browser COCO-SSD detection, per-camera tracking, and live occupancy analytics.',
    images: [
      {
        url: '/assets/demo-workspace-frame.jpg',
        width: 1280,
        height: 720,
        alt: 'SIGHTFORGE real-time computer vision inspection workspace frame',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'SIGHTFORGE | See. Track. Understand.',
    description:
      'Real-time edge computer vision console for local camera detection, multi-object tracking, and occupancy analytics.',
    images: ['/assets/demo-workspace-frame.jpg'],
  },
  icons: {
    icon: '/icon.svg',
    shortcut: '/icon.svg',
    apple: '/icon.svg',
  },
  category: 'technology',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0F141E',
  colorScheme: 'dark',
};

const softwareApplicationSchema = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'SIGHTFORGE',
  applicationCategory: 'BusinessApplication',
  operatingSystem: 'Web Browser',
  description:
    'Real-time edge computer vision console for local browser webcam person detection, per-camera object tracking, and occupancy analytics.',
  featureList: [
    'Browser-local TensorFlow.js COCO-SSD person detection',
    'Isolated per-camera greedy IoU multi-object tracking',
    'Real-time confidence and IoU threshold controls',
    'Session CSV activity log export',
    'Optional Python YOLOv8 and ByteTrack RTSP integration',
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${instrumentSerif.variable} ${inter.variable} ${jetbrainsMono.variable}`}
    >
      <body className="font-sans bg-[#0F141E] text-[#F8FAFC] min-h-screen antialiased selection:bg-[#3B82F6] selection:text-white">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(softwareApplicationSchema),
          }}
        />
        {children}
      </body>
    </html>
  );
}
