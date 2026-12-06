import type { Metadata } from 'next';
import { Montserrat } from 'next/font/google';
import './globals.css';

const montserrat = Montserrat({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-montserrat',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'SIGHTFORGE - Intelligent Computer Vision Platform',
  description:
    'Real-time AI computer vision workspace for multi-camera streams, person detection, pose estimation, and edge tracking.',
  openGraph: {
    title: 'SIGHTFORGE - Intelligent Computer Vision Platform',
    description:
      'Real-time AI computer vision workspace for multi-camera streams, person detection, pose estimation, and edge tracking.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={montserrat.variable}>
      <body className="font-sans bg-[#F7F7F3] text-[#1B1D1A] min-h-screen antialiased">
        {children}
      </body>
    </html>
  );
}
