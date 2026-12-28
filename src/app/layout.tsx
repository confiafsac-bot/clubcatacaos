import type { Metadata, Viewport } from 'next';
import './globals.css';
import { BottomNav } from '@/components/BottomNav';
import { RegistrarSW } from '@/components/RegistrarSW';
export const metadata: Metadata = {
  title: 'ClubCatacaos.com · Directorio Verificado & Carnet QR',
  description:
    'Comercios verificados, precios de referencia, rutas y carnet digital QR en Catacaos, Piura.',
};
export const viewport: Viewport = {
  themeColor: '#070c12',
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es" className="dark">
      <body className="min-h-screen bg-[#070c12] text-slate-100 antialiased pb-24">
        <RegistrarSW />
        {children}
        <BottomNav />
      </body>
    </html>
  );
}
