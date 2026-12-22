import type { Metadata, Viewport } from 'next';
import { Instrument_Sans } from 'next/font/google';
import { Notificaciones } from '@/compartido/interfaz/notificaciones';
import './globals.css';

const instrument = Instrument_Sans({
  subsets: ['latin', 'latin-ext'],
  variable: '--fuente-instrument',
  display: 'swap',
});

export const metadata: Metadata = {
  title: { default: 'Proyectos', template: '%s · Proyectos' },
  description: 'Proyectos personales y freelance: qué toca ahora, qué entrego y cuándo.',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  interactiveWidget: 'resizes-content',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f6f6f4' },
    { media: '(prefers-color-scheme: dark)', color: '#111214' },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={instrument.variable}>
      <body className="min-h-dvh font-sans antialiased">
        {children}
        <Notificaciones />
      </body>
    </html>
  );
}
