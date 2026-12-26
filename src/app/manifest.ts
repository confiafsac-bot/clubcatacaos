import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'ClubCatacaos — Pasaporte Identicard',
    short_name: 'ClubCatacaos',
    description: 'Directorio verificado y pasaporte QR de descuentos en Catacaos.',
    start_url: '/pasaporte',
    scope: '/',
    display: 'standalone',
    background_color: '#070c12',
    theme_color: '#0b8064',
    lang: 'es-PE',
    icons: [
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
  };
}