import type { Metadata, Viewport } from 'next'
import { Hanken_Grotesk } from 'next/font/google'
import type { ReactNode } from 'react'
import { copy, htmlLang, path, site, type Lang } from '@/lib/content'
import { akkuratFaces } from '@/lib/fonts'
import '@/app/globals.css'

const fallback = Hanken_Grotesk({ subsets: ['latin'], variable: '--font-fallback' })

/** Search engines get both languages of every page. */
export const alternates = (lang: Lang, page: '' | 'privacy' | 'terms' = ''): Metadata['alternates'] => ({
  canonical: path(lang, page),
  languages: { en: path('en', page), 'zh-CN': path('zh', page), 'x-default': path('en', page) },
})
export const homeMetadata = (lang: Lang): Metadata => ({
  title: `${site.brand} – ${copy[lang].title}`, description: copy[lang].description, alternates: alternates(lang),
})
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

export function Document({ lang, children }: { lang: Lang; children: ReactNode }) {
  const faces = akkuratFaces()
  return (
    <html lang={htmlLang[lang]} className={fallback.variable} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: pickTheme }} />{faces && <style dangerouslySetInnerHTML={{ __html: faces }} />}</head>
      <body>{children}</body>
    </html>
  )
}
