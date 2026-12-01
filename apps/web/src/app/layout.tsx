import type { Metadata } from 'next';
import { IBM_Plex_Mono, Rubik } from 'next/font/google';
import './globals.css';

const rubik = Rubik({ subsets: ['latin'], variable: '--font-rubik', display: 'swap' });
const plexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['500'],
  variable: '--font-plex-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'),
  title: {
    default: 'OMO-OYE Enterprise — Cars from the USA, delivered to Nigeria',
    template: '%s · OMO-OYE Enterprise',
  },
  description:
    'OMO-OYE Enterprise buys cars at US auctions and delivers them home to Nigeria. Auto dealership, shipping, luggage cargo.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${rubik.variable} ${plexMono.variable}`}>
      <body className="min-h-dvh bg-surface font-sans text-body text-ink antialiased">
        {children}
      </body>
    </html>
  );
}
