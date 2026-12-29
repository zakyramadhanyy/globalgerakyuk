'use client'
import { sections, site } from '@/lib/content'
import { setSound } from '@/lib/sound'
import { useStore } from '@/lib/store'
import { LanguageToggle, useCopy } from './Language'
import { Logo } from './Logo'
import { Magnetic } from './Magnetic'
import { ThemeToggle } from './ThemeToggle'

export function Header() {
  const go = useStore((s) => s.go)
  const t = useCopy()
  return (
    <header className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center justify-between px-5 py-5 max-[379px]:px-4 sm:px-8">
      <button className="pointer-events-auto cursor-pointer py-1" aria-label={`${site.brand}, ${t.backToStart}`} onClick={() => go(0)}>
        <Logo className="h-8 w-auto max-[379px]:h-7 sm:h-9" />
      </button>
      <div className="pointer-events-auto flex items-center gap-2 max-[379px]:gap-1.5">
        <LanguageToggle />
        <ThemeToggle />
        <Magnetic><button className="btn btn-solid max-[379px]:px-2.5! max-[379px]:text-sm!" onClick={() => go(sections.length - 1)}>{t.contact}</button></Magnetic>
      </div>
    </header>
  )
}

const Chevron = ({ up }: { up?: boolean }) => (
  <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d={up ? 'm6 15 6-6 6 6' : 'm6 9 6 6 6-6'} /></svg>
)

export function SideNav() {
  const { section, go, step, sound } = useStore()
  const t = useCopy()
  const toggle = () => {
    setSound(!sound)
    useStore.setState({ sound: !sound })
  }
  return (
    <nav aria-label={t.sectionsNav} className="absolute right-3 top-1/2 z-30 flex -translate-y-1/2 flex-col items-center gap-2 sm:right-6 bar:inset-x-5! bar:bottom-4 bar:top-auto! bar:translate-y-0! bar:flex-row-reverse! bar:justify-between">
      <div className="panel relative hidden flex-col rounded-xl py-1.5 rail:flex">
        <span data-progress aria-hidden className="absolute bottom-5 left-1/2 top-5 w-0.5 origin-top rounded-full bg-go" style={{ transform: 'translateX(-50%) scaleY(0)' }} />
        {sections.map((s, i) => (
          <button key={s} aria-label={t.sections[s].nav} aria-current={i === section ? 'true' : undefined} onClick={() => go(i)} className="group relative grid size-7 cursor-pointer place-items-center rounded-full">
            <span className={`size-2 rounded-full transition duration-300 group-hover:opacity-100 ${i === section ? 'scale-125 bg-go' : 'bg-ink opacity-35'}`} />
            <span className="panel t-small pointer-events-none absolute right-9 whitespace-nowrap rounded-lg px-3 py-1 opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100">{t.sections[s].nav}</span>
          </button>
        ))}
      </div>
      <div className="panel flex flex-col rounded-xl rail:hidden bar:flex-row!">
        <button aria-label={t.previous} disabled={!section} onClick={() => step(-1)} className="grid size-11 place-items-center disabled:opacity-35"><Chevron up /></button>
        <button aria-label={t.next} onClick={() => step(1)} className="grid size-11 place-items-center"><Chevron /></button>
      </div>
      <div aria-hidden className="hidden min-w-0 flex-col items-center gap-2 bar:flex">
        <div className="flex gap-2">{sections.map((s, i) => <span key={s} className={`h-1.5 rounded-full transition-all duration-300 ${i === section ? 'w-5 bg-go' : 'w-1.5 bg-ink opacity-35'}`} />)}</div>
        <span className="text-xs text-muted">{t.sections[sections[section]].nav}</span>
      </div>
      <button aria-label={t.sound} aria-pressed={sound} onClick={toggle} className="panel grid size-11 cursor-pointer place-items-center rounded-xl md:size-9">
        <svg viewBox="0 0 24 24" className="size-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
          {[5, 10, 15, 20].map((x, i) => {
            const h = sound ? [4, 8, 6, 3][i] : 1
            return <line key={x} x1={x} x2={x} y1={12 - h} y2={12 + h} style={{ transition: 'all .4s' }} />
          })}
        </svg>
      </button>
    </nav>
  )
}
