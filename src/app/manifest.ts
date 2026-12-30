import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Costumizer — Cosplay Planner',
    short_name: 'Costumizer',
    description: 'Plan it, build it, wear it — your whimsical cosplay planner, shopping list, and convention companion.',
    start_url: '/cosplays',
    display: 'standalone',
    background_color: '#fff5fb',
    theme_color: '#ff8fc7',
    icons: [
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
        purpose: 'any',
      },
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
    ],
  }
}
