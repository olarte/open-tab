import type { Metadata, Viewport } from 'next'
import { GeistMono } from 'geist/font/mono'
import { GeistSans } from 'geist/font/sans'
import './globals.css'
import { AppFrame } from '@/components/shell'
import { Providers } from '@/lib/providers'
import { CapBanner } from './cap-banner'

export const metadata: Metadata = {
  title: 'Open Tab - Agentic Family Payments',
  description: 'A household agent that buys what a family needs, on rules they set, paid in USDC.',
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  interactiveWidget: 'resizes-content',
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable} h-full antialiased`}>
      <body className="flex h-dvh flex-col overflow-hidden font-sans">
        <CapBanner />
        <Providers>
          <AppFrame>{children}</AppFrame>
        </Providers>
      </body>
    </html>
  )
}
