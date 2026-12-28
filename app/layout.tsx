import type { Metadata, Viewport } from 'next'
import { Hanken_Grotesk } from 'next/font/google'
import type { ReactNode } from 'react'
import { site } from '@/lib/content'
import { akkuratFaces } from '@/lib/fonts'
import './globals.css'

const fallback = Hanken_Grotesk({ subsets: ['latin'], variable: '--font-fallback' })

export const metadata: Metadata = { title: `${site.brand} – ${site.title}`, description: site.description }
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#e8eee8' },
    { media: '(prefers-color-scheme: dark)', color: '#07100b' },
  ],
}

// Runs before first paint: saved choice, otherwise the system setting.
const pickTheme = `try{var t=localStorage.getItem('theme')}catch(e){}document.documentElement.dataset.theme=t==='light'||t==='dark'?t:matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'`

export default function Layout({ children }: { children: ReactNode }) {
  const faces = akkuratFaces()
  return (
    <html lang="en" className={fallback.variable} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: pickTheme }} />{faces && <style dangerouslySetInnerHTML={{ __html: faces }} />}</head>
      <body>{children}</body>
    </html>
  )
}
