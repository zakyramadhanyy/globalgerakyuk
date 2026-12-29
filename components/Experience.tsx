'use client'
import dynamic from 'next/dynamic'
import { useEffect, useRef } from 'react'
import { sections, type DeviceId, type Lang } from '@/lib/content'
import { COUNT, scroll } from '@/lib/scroll'
import { useStore } from '@/lib/store'
import { Cursor } from './ui/Cursor'
import { Header, SideNav } from './ui/Chrome'
import { LanguageProvider } from './ui/Language'
import { Preloader } from './ui/Preloader'
import { ScrollCue } from './ui/ScrollCue'
import { Sections } from './ui/Sections'
import { useNavigation } from './ui/useNavigation'

const World = dynamic(() => import('./scene/World'), { ssr: false })

export function Experience({ lang, media }: { lang: Lang; media: Record<DeviceId, string> }) {
  const entered = useStore((s) => s.entered)
  const track = useRef<HTMLDivElement>(null)
  useNavigation(track)
  useEffect(() => {
    useStore.setState({ theme: document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light' })
    // Lets a link such as /#contact open on that section.
    const i = sections.findIndex((id) => id === location.hash.slice(1))
    if (i > 0) {
      scroll.pos = i
      useStore.setState({ section: i })
    }
  }, [])
  return (
    <LanguageProvider initial={lang}>
      {/* What the browser scrolls: one stop per section, and the start again at the end. */}
      {entered && <div ref={track} className="track" aria-hidden>{Array.from({ length: COUNT + 1 }, (_, i) => <div key={i} />)}</div>}
      <div className="stage">
      {/* As tall as the screen without the phone's address bar, so the picture holds still when that bar slides away. */}
      <div className="absolute inset-x-0 top-0 h-lvh" aria-hidden><World media={media} /></div>
      <div
        data-dim
        className="pointer-events-none absolute -inset-10 bg-bg/55 backdrop-blur-[11px]"
        style={{ opacity: 0, visibility: 'hidden' }}
      />
      <div inert={!entered}>
        <Header />
        <Sections />
        <SideNav />
        <ScrollCue />
      </div>
      <Preloader />
      <Cursor />
      </div>
    </LanguageProvider>
  )
}
