'use client'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { copy, htmlLang, path, site, type Lang } from '@/lib/content'
import { useStore } from '@/lib/store'

const Context = createContext<{ lang: Lang; set?: (l: Lang) => void }>({ lang: 'en' })
export const useLang = () => useContext(Context).lang
export const useCopy = () => copy[useLang()]

/** Holds the language for the one-page site, so switching keeps the 3D scene and the current section. */
export function LanguageProvider({ initial, children }: { initial: Lang; children: ReactNode }) {
  const [lang, setLang] = useState(initial)
  useEffect(() => {
    document.documentElement.lang = htmlLang[lang]
    // The 3D scene reads this after the page has the new words, because it measures them.
    useStore.setState({ lang })
  }, [lang])
  const set = (l: Lang) => {
    setLang(l)
    document.title = `${site.brand} – ${copy[l].title}`
    history.replaceState(null, '', path(l) + location.hash)
  }
  return <Context value={{ lang, set }}>{children}</Context>
}

/** A real link to the other language, upgraded to an instant switch inside the one-page site. */
export function LanguageToggle({ lang: fixed, page = '' }: { lang?: Lang; page?: '' | 'privacy' | 'terms' }) {
  const context = useContext(Context)
  const other: Lang = (fixed ?? context.lang) === 'en' ? 'zh' : 'en'
  return (
    <a
      className="icon-btn panel w-auto! min-w-11 px-2 text-sm font-semibold"
      href={path(other, page)} hrefLang={htmlLang[other]} lang={htmlLang[other]}
      aria-label={other === 'zh' ? '切换到中文' : 'Switch to English'}
      onClick={(e) => {
        if (!context.set || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
        e.preventDefault()
        context.set(other)
      }}
    >
      {other === 'zh' ? '中文' : 'EN'}
    </a>
  )
}
