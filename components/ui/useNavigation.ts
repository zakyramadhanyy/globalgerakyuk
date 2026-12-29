import type { RefObject } from 'react'
import { box, COUNT, MAX_DPR, pilot, presence, quiet, reveals, scroll, smooth } from '@/lib/scroll'
import { sections } from '@/lib/content'
import { gsap, ScrollTrigger, useGSAP } from '@/lib/gsap'
import { whoosh } from '@/lib/sound'
import { reducedMotion, useStore } from '@/lib/store'

/**
 * The browser scrolls a tall empty track (see `.track`); ScrollTrigger turns that into `scroll.pos`, and one loop
 * moves everything on the page that follows it. With a mouse, ScrollTrigger settles on the next section.
 * On touch screens CSS scroll snap does, which keeps the phone's own momentum and stops at every section.
 */
export function useNavigation(track: RefObject<HTMLDivElement | null>) {
  const entered = useStore((s) => s.entered)
  useGSAP(() => {
    const el = track.current
    if (!entered || !el) return
    const s = () => useStore.getState()
    const root = document.documentElement
    const still = reducedMotion()
    const touch = matchMedia('(hover: none) and (pointer: coarse)').matches
    const y = (i: number) => (el.firstElementChild as HTMLElement).offsetHeight * i
    const place = (i: number) => window.scrollTo({ top: y(i), behavior: 'instant' })
    const restoration = history.scrollRestoration
    history.scrollRestoration = 'manual'

    // The scene glides after the scrollbar, so wheel clicks and flicks never look like steps.
    const glide = gsap.quickTo(scroll, 'pos', { duration: 1, ease: 'power3' })
    const follow = (to: number) => {
      if (still) scroll.pos = Math.round(to)
      else glide(to)
    }
    const hold = (at: number) => {
      glide.tween.pause()
      scroll.pos = at
    }

    let walk: gsap.core.Tween | null = null, flight: gsap.core.Tween | null = null, pressed = false
    const arrive = () => {
      scroll.goal = null
      root.classList.remove('travelling')
    }

    /** A direct flight for sections that are not next door. The scrollbar waits at the destination. */
    const fly = (to: number, duration: number) => {
      hold(scroll.pos)
      const jump = { from: scroll.pos, to, p: 0 }
      scroll.jump = jump
      scroll.goal = to
      place(to)
      flight = gsap.to(jump, {
        p: 1, duration: still ? 0.01 : duration, ease: 'none',
        onUpdate: () => { scroll.pos = jump.from + (to - jump.from) * smooth(0, 1, jump.p) },
        onComplete: () => {
          scroll.jump = null
          hold(to)
          arrive()
          // Any scrolling done during the flight counts now.
          follow(trigger.progress * COUNT)
        },
      })
    }

    const trigger = ScrollTrigger.create({
      trigger: el, start: 0, end: () => y(COUNT), invalidateOnRefresh: true,
      snap: touch || still ? undefined : { snapTo: 1 / COUNT, duration: { min: 0.4, max: 0.9 }, delay: 0.02, ease: 'power1.out', inertia: false },
      onUpdate: (self) => { if (!scroll.jump) follow(self.progress * COUNT) },
    })

    pilot.go = (to) => {
      if (scroll.jump) { flight?.kill(); scroll.jump = null }
      walk?.kill()
      // Contact to Home carries on round the loop.
      const end = to === 0 && scroll.pos > COUNT - 1.5 ? COUNT : to
      if (still || Math.abs(end - scroll.pos) > 1.6) { fly(end % COUNT, 2.8); return }
      scroll.goal = end
      root.classList.add('travelling')
      walk = gsap.to(window, { duration: 1.15, ease: 'power2.inOut', scrollTo: { y: y(end), autoKill: true, onAutoKill: arrive }, onComplete: arrive })
    }

    // A new window size changes the length of the track, so stay on the section being read.
    let height = y(1)
    const resized = () => {
      if (y(1) === height) return
      height = y(1)
      if (!scroll.jump && !walk?.isActive()) { place(s().section); hold(s().section) }
    }
    ScrollTrigger.addEventListener('refresh', resized)

    const key = (e: KeyboardEvent) => {
      const at = e.target as HTMLElement
      if (at instanceof HTMLInputElement || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'ArrowDown' || e.key === 'PageDown') s().step(1)
      else if (e.key === 'ArrowUp' || e.key === 'PageUp') s().step(-1)
      else if (e.key === ' ' && !at.closest('button, a')) s().step(e.shiftKey ? -1 : 1)
      else if (e.key === 'Home') s().go(0)
      else if (e.key === 'End') s().go(COUNT - 1)
      else return
      e.preventDefault()
    }
    const down = () => { pressed = true }
    const up = (e: TouchEvent) => { pressed = e.touches.length > 0 }

    const copy = [...document.querySelectorAll<HTMLElement>('[data-copy]')]
    const [dim, bar, cue] = ['dim', 'progress', 'cue'].map((n) => document.querySelector<HTMLElement>(`[data-${n}]`)!)
    const canvas = document.querySelector('canvas')
    const put = (e: HTMLElement, prop: 'opacity' | 'transform' | 'visibility', v: string) => { if (e.style[prop] !== v) e.style[prop] = v }
    let last = scroll.pos
    const frame = (_: number, ms: number) => {
      // The end of the track is the start again: swap one for the other while nothing is moving.
      if (!scroll.jump && !pressed && trigger.progress === 1 && scroll.pos > COUNT - 0.002) {
        hold(0)
        last = 0
        arrive()
        place(0)
      }
      scroll.velocity = gsap.utils.clamp(-3, 3, (scroll.pos - last) / Math.max(0.001, ms / 1000))
      last = scroll.pos

      const at = scroll.jump ? scroll.jump.to : Math.round(scroll.pos) % COUNT
      if (at !== s().section) useStore.setState({ section: at, gripping: false, tour: true })

      let shade = 0
      copy.forEach((c, i) => {
        const [k, d] = presence(i)
        if (i === 5 || i === 7) shade = Math.max(shade, k)
        put(c, 'opacity', Math.min(1, k * 2.5).toFixed(3))
        reveals[i]?.time(d <= 0 ? k : 2 - k)
      })
      put(cue, 'opacity', presence(at)[0].toFixed(3))
      // Keep lines clear of whatever copy is showing.
      const text = at === 5 || at === 7 ? null : copy[at].firstElementChild!.getBoundingClientRect()
      const k = presence(at)[0]
      if (text && k > 0.01) Object.assign(box, { x: text.x + text.width / 2, y: text.y + text.height / 2, rx: (text.width / 2 + 70) * k, ry: (text.height / 2 + 34) * k })
      else Object.assign(box, { x: -1e5, y: -1e5, rx: 1, ry: 1 })
      const dpr = Math.min(MAX_DPR, Math.max(1, devicePixelRatio))
      quiet.value = [box.x * dpr, ((canvas?.clientHeight ?? innerHeight) - box.y) * dpr, box.rx * dpr, box.ry * dpr]
      put(dim, 'opacity', shade.toFixed(3))
      put(dim, 'visibility', shade > 0.002 ? 'visible' : 'hidden')
      const p = scroll.pos
      put(bar, 'transform', `translateX(-50%) scaleY(${(p <= COUNT - 1 ? p / (COUNT - 1) : COUNT - p).toFixed(4)})`)
    }

    fly(s().section, 3.2)
    gsap.ticker.add(frame)
    const off = useStore.subscribe((a, b) => {
      if (a.section === b.section) return
      whoosh(a.section > b.section)
      history.replaceState(null, '', a.section ? `#${sections[a.section]}` : location.pathname)
    })
    window.addEventListener('keydown', key)
    window.addEventListener('touchstart', down, { passive: true })
    window.addEventListener('touchend', up)
    window.addEventListener('touchcancel', up)
    return () => {
      off()
      gsap.ticker.remove(frame)
      ScrollTrigger.removeEventListener('refresh', resized)
      walk?.kill()
      flight?.kill()
      scroll.jump = null
      arrive()
      pilot.go = () => {}
      history.scrollRestoration = restoration
      window.removeEventListener('keydown', key)
      window.removeEventListener('touchstart', down)
      window.removeEventListener('touchend', up)
      window.removeEventListener('touchcancel', up)
    }
  }, { dependencies: [entered] })
}
