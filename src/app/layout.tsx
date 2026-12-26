import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'ClubCatacaos.com · Directorio Verificado y Rutas',
  description: 'Directorio verificado, precios de referencia y pasaporte QR en Catacaos, Piura.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es" className="dark">
      <body className="min-h-screen bg-slate-950 text-slate-100 antialiased">
        {children}
      </body>
    </html>
  );
}