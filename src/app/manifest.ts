import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'PIPA',
    short_name: 'PIPA',
    description: 'Prontuário individual dos colaboradores do Grupo 2W',
    start_url: '/colaboradores',
    display: 'standalone',
    background_color: '#f4f2ee',
    theme_color: '#0f6e5c',
    lang: 'pt-BR',
    icons: [
      { src: '/icons/icone-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icone-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    ],
  };
}
