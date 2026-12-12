import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Stronglifts',
    short_name: 'Stronglifts',
    description: 'A private StrongLifts 5×5 logger.',
    start_url: '/',
    display: 'standalone',
    background_color: '#131313',
    theme_color: '#CFF008',
    icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }],
  }
}
