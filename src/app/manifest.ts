import type { MetadataRoute } from 'next';
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Club Catacaos',
    short_name: 'Club Catacaos',
    description:
      'Directorio verificado y carnet digital QR para descuentos en negocios de Catacaos.',
    start_url: '/',
    display: 'standalone',
    background_color: '#0b1318',
    theme_color: '#0b8064',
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
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
