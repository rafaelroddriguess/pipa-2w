import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'PIPA – Grupo 2W',
  description: 'Prontuário individual dos colaboradores',
  appleWebApp: { capable: true, title: 'PIPA', statusBarStyle: 'default' },
  icons: { icon: '/icons/icone-192.png', apple: '/icons/icone-192.png' },
};

export const viewport: Viewport = { themeColor: '#0f6e5c', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
