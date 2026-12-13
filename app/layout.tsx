import type { Metadata, Viewport } from 'next'
import { Urbanist } from 'next/font/google'
import './globals.css'
import { Toaster } from '@/components/ui/sonner'
import { cn } from '@/lib/utils'

const urbanist = Urbanist({
  subsets: ['latin'],
  weight: 'variable',
  display: 'swap',
  fallback: ['sans-serif'],
  variable: '--font-urbanist',
})

export const metadata: Metadata = {
  title: { default: 'Stronglifts', template: '%s · Stronglifts' },
  description: 'A private StrongLifts 5×5 logger.',
  robots: { index: false, follow: false },
}

export const viewport: Viewport = {
  themeColor: '#131313',
  colorScheme: 'dark',
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={cn('dark h-full antialiased', urbanist.className, urbanist.variable)}>
      <body className="flex min-h-full flex-col">
        {children}
        <Toaster />
      </body>
    </html>
  )
}
