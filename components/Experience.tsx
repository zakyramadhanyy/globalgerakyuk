'use client'
import dynamic from 'next/dynamic'
import { useEffect } from 'react'
import { sections, type DeviceId, type Lang } from '@/lib/content'
import { scroll } from '@/lib/scroll'
import { useStore } from '@/lib/store'
import { Cursor } from './ui/Cursor'
import { Header, SideNav } from './ui/Chrome'
import { LanguageProvider } from './ui/Language'
import { Preloader } from './ui/Preloader'
import { Sections } from './ui/Sections'
import { useNavigation } from './ui/useNavigation'

const World = dynamic(() => import('./scene/World'), { ssr: false })

export function Experience({ lang, media }: { lang: Lang; media: Record<DeviceId, string> }) {
  const entered = useStore((s) => s.entered)
  useNavigation()
  useEffect(() => {
    useStore.setState({ theme: document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light' })
    // Lets a link such as /#contact open on that section.
    const i = sections.findIndex((id) => id === location.hash.slice(1))
    if (i > 0) {
      scroll.pos = scroll.target = i
      useStore.setState({ section: i })
    }
  }, [])
  return (
    <LanguageProvider initial={lang}><div className="locked">
      <div className="absolute inset-0" aria-hidden><World media={media} /></div>
      <div
        data-dim
        className="pointer-events-none absolute -inset-10 bg-bg/55 backdrop-blur-[11px]"
        style={{ opacity: 0, visibility: 'hidden' }}
      />
      <div inert={!entered}>
        <Header />
        <Sections />
        <SideNav />
      </div>
      <Preloader />
      <Cursor />
    </div></LanguageProvider>
  )
}
