'use client'
import { useRef } from 'react'
import { sections } from '@/lib/content'
import { gsap, useGSAP } from '@/lib/gsap'
import { useStore } from '@/lib/store'
import { useCopy } from './Language'
import { useStill } from './useStill'

/**
 * Shows the way down. On the opening it says how to move: a mouse wheel turning, or on touch screens a finger swiping up.
 * On wide screens it then names the next section; upright phones have that name in the bottom bar.
 */
export function ScrollCue() {
  const root = useRef<HTMLDivElement>(null)
  const t = useCopy()
  const still = useStill()
  const section = useStore((s) => s.section)
  const step = useStore((s) => s.step)
  const first = !section, last = section === sections.length - 1

  useGSAP(() => {
    if (still) return
    gsap.timeline({ repeat: -1, repeatDelay: 0.5 })
      .fromTo('[data-wheel]', { y: -3, opacity: 0 }, { y: 0, opacity: 1, duration: 0.3, ease: 'power2.out' })
      .to('[data-wheel]', { y: 8, opacity: 0, duration: 0.8, ease: 'power2.in' })
    gsap.timeline({ repeat: -1, repeatDelay: 0.5 })
      .fromTo('[data-finger]', { y: 9, opacity: 0 }, { y: 6, opacity: 1, duration: 0.25 })
      .to('[data-finger]', { y: -9, duration: 0.75, ease: 'power2.inOut' })
      .to('[data-finger]', { opacity: 0, duration: 0.25 }, '-=0.15')
    gsap.fromTo('[data-chevron]', { y: -2 }, { y: 3, duration: 0.7, ease: 'sine.inOut', repeat: -1, yoyo: true })
  }, { scope: root, dependencies: [still, first], revertOnUpdate: true })

  return (
    <div
      ref={root} data-cue style={{ opacity: 0 }}
      className={`pointer-events-none absolute inset-x-0 bottom-7 z-20 flex justify-center px-5 sm:px-8 wide:justify-start short:bottom-4 bar:bottom-[5.25rem] ${last ? 'hidden' : first ? '' : 'bar:hidden short:hidden'}`}
    >
      <button className="cue panel pointer-events-auto" onClick={() => step(1)}>
        {first
          ? <>
              <span aria-hidden className="grid size-9 place-items-center rounded-full bg-[var(--primary)] text-[var(--on-primary)]">
                <svg viewBox="0 0 24 24" className="size-6 pointer-coarse:hidden" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                  <rect x="6.5" y="2.5" width="11" height="19" rx="5.5" /><path data-wheel d="M12 7v3" strokeWidth="2.4" />
                </svg>
                <svg viewBox="0 0 24 24" className="hidden size-6 pointer-coarse:block" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 21V4M7.5 8.5 12 4l4.5 4.5" opacity=".45" /><circle data-finger cx="12" cy="13" r="3.6" fill="currentColor" stroke="none" />
                </svg>
              </span>
              <span className="pointer-coarse:hidden">{t.scrollCue}</span><span className="hidden pointer-coarse:inline">{t.swipeCue}</span>
            </>
          : <>
              {!last && t.upNext(t.sections[sections[section + 1]].nav)}
              <svg data-chevron viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="m6 9 6 6 6-6" /></svg>
            </>}
      </button>
    </div>
  )
}
