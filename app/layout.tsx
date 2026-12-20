import type { Metadata, Viewport } from 'next';
import './globals.css';
import { AppProvider } from '@/context/AppContext';
import { PWARegister } from '@/components/PWA/PWARegister';
import { DebugPanelLoader } from '@/components/Debug/DebugPanelLoader';

export const viewport: Viewport = {
  themeColor: '#000000',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  title: {
    default: 'ZenX Tube — Modern Video Streaming',
    template: '%s · ZenX Tube',
  },
  description:
    'ZenX Tube is a polished, independent YouTube alternative with a dark AMOLED interface, SponsorBlock, DeArrow, Shorts, subscriptions, floating mini-player, persistent playback, and full PWA support.',
  manifest: '/manifest.json',
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml', sizes: 'any' },
      { url: '/favicon.ico', sizes: '16x16 32x32 48x48', type: 'image/x-icon' },
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [
      { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
    shortcut: ['/icon.svg'],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'ZenX Tube',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html className="dark" lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
                const dark = localStorage.getItem('zenx_dark_mode');
                if (dark === 'false') {
                  document.documentElement.classList.remove('dark');
                } else {
                  document.documentElement.classList.add('dark');
                }
              } catch (e) {
                document.documentElement.classList.add('dark');
              }
            `,
          }}
        />
      </head>
      <body className="bg-white dark:bg-black text-gray-900 dark:text-gray-100 antialiased min-h-screen transition-colors font-sans selection:bg-zenx-red/40 selection:text-white">
        <AppProvider>
          {children}
          <PWARegister />
          <DebugPanelLoader />
        </AppProvider>
      </body>
    </html>
  );
}

