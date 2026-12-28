import { useEffect } from 'react'
import { box, COUNT, MAX_DPR, presence, quiet, scroll, smooth } from '@/lib/scroll'
import { sections } from '@/lib/content'
import { whoosh } from '@/lib/sound'
import { reducedMotion, useStore } from '@/lib/store'

const PIXELS = 600 // wheel distance for one section
const COMMIT = 0.1 // past this share of the way, letting go carries on to the next section
const STIFF = 3.4 // how quickly the page catches up with the hand

/** Scrubs the page with wheel and touch, then settles on a section. Keys step. Past the end it loops. */
export function useNavigation() {
  useEffect(() => {
    const s = () => useStore.getState()
    let anchor = 0, held = false, loose = false, wheelAt = 0, size = 0
    let touch: { x: number; y: number; from: number; on: boolean } | null = null

    const drag = (to: number) => {
      scroll.target = Math.max(0, Math.min(anchor + 1, Math.max(anchor - 1, to)))
      loose = true
    }
    const settle = () => {
      if (!loose) return
      loose = false
      const d = scroll.target - anchor
      scroll.target = Math.max(0, anchor + (Math.abs(d) > COMMIT ? Math.sign(d) : 0))
    }
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey) return
      e.preventDefault()
      if (!s().entered || scroll.jump || held) return
      const dy = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? innerHeight : 1)
      const now = performance.now()
      const arrived = Math.abs(scroll.pos - scroll.target) < 0.04 && Math.abs(scroll.target - anchor) >= 1
      // A fling keeps sending ever smaller events; only a pause or a fresh push may move past the next section.
      // A short gap followed by a weaker event is the same fling on a slow frame, not a new one.
      const gap = now - wheelAt
      if (gap > 400 || (gap > 150 && Math.abs(dy) >= size) || (arrived && Math.abs(dy) > size * 1.4 + 12)) {
        settle()
        anchor = Math.round(scroll.target)
      }
      wheelAt = now
      size = Math.abs(dy)
      // A mouse wheel moves in clicks: one click is one section, in a single motion.
      if (Math.abs(dy) >= 100 && scroll.target === anchor) { scroll.target = Math.max(0, anchor + Math.sign(dy)); return }
      if (Math.abs(scroll.target - scroll.pos) < 2) drag(scroll.target + dy / PIXELS)
    }
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || !s().entered) return
      if (e.key === 'ArrowDown' || e.key === 'PageDown') s().step(1)
      else if (e.key === 'ArrowUp' || e.key === 'PageUp') s().step(-1)
      else if (e.key === 'Home') s().go(0)
      else if (e.key === 'End') s().go(COUNT - 1)
      else return
      loose = false
      e.preventDefault()
    }
    const down = (e: TouchEvent) => {
      if (touch?.on) settle()
      held = false
      const el = e.target as Element
      const ok = e.touches.length === 1 && s().entered && !scroll.jump && !el.closest('input, [data-hold]')
      touch = ok ? { x: e.touches[0].clientX, y: e.touches[0].clientY, from: 0, on: false } : null
    }
    const move = (e: TouchEvent) => {
      if (!touch || scroll.jump) return
      const { clientX: x, clientY: y } = e.touches[0]
      if (!touch.on) {
        if (Math.hypot(x - touch.x, y - touch.y) < 10) return
        if (Math.abs(x - touch.x) > Math.abs(y - touch.y)) { touch = null; return }
        anchor = Math.round(scroll.target)
        Object.assign(touch, { on: true, y, from: scroll.target })
        held = true
      }
      drag(touch.from + (touch.y - y) / (innerHeight * 0.7))
    }
    const up = () => {
      if (touch?.on) settle()
      touch = null
      held = false
    }

    // One loop moves the scroll position and everything in the page that follows it.
    const copy = [...document.querySelectorAll<HTMLElement>('[data-copy]')]
    const dim = document.querySelector<HTMLElement>('[data-dim]')!
    const bar = document.querySelector<HTMLElement>('[data-progress]')!
    const put = (el: HTMLElement, prop: 'opacity' | 'transform' | 'visibility', v: string) => { if (el.style[prop] !== v) el.style[prop] = v }
    let last = performance.now(), raf = 0, entered = false
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const still = reducedMotion()
      if (!s().entered) return
      if (!entered) {
        entered = true
        scroll.jump = { from: scroll.pos, to: s().section, p: 0, dur: 3.2 }
      }
      if (loose && !held && now - wheelAt > 150) settle()

      const { jump } = scroll
      if (jump) {
        jump.p = still ? 1 : Math.min(1, jump.p + dt / jump.dur)
        scroll.pos = jump.from + (jump.to - jump.from) * smooth(0, 1, jump.p)
        if (jump.p === 1) {
          scroll.pos = scroll.target = jump.to
          scroll.jump = null
          loose = false
        }
      } else if (still) scroll.pos = loose ? scroll.pos : scroll.target
      else {
        // Critically damped spring: no jolt at the start, no overshoot at the end.
        const x = scroll.pos - scroll.target, k = (scroll.velocity + STIFF * x) * dt, f = Math.exp(-STIFF * dt)
        scroll.pos = scroll.target + (x + k) * f
        scroll.velocity = (scroll.velocity - STIFF * k) * f
        if (!loose && Math.abs(scroll.pos - scroll.target) < 0.0004) { scroll.pos = scroll.target; scroll.velocity = 0 }
      }
      if (scroll.pos >= COUNT) { scroll.pos -= COUNT; scroll.target -= COUNT; anchor -= COUNT }

      const at = scroll.jump ? scroll.jump.to : Math.round(scroll.pos) % COUNT
      if (at !== s().section) useStore.setState({ section: at, gripping: false, tour: true })

      let shade = 0
      copy.forEach((el, i) => {
        const [k, d] = presence(i)
        if (i === 5 || i === 7) shade = Math.max(shade, k)
        put(el, 'opacity', k.toFixed(3))
        put(el, 'transform', still || Math.abs(d) < 0.001 || !k ? 'none' : `translate3d(0,${(-d * 110).toFixed(1)}px,0)`)
      })
      // Keep lines clear of whatever copy is showing.
      const text = at === 5 || at === 7 ? null : copy[at].firstElementChild!.getBoundingClientRect()
      const k = presence(at)[0]
      if (text && k > 0.01) Object.assign(box, { x: text.x + text.width / 2, y: text.y + text.height / 2, rx: (text.width / 2 + 70) * k, ry: (text.height / 2 + 34) * k })
      else Object.assign(box, { x: -1e5, y: -1e5, rx: 1, ry: 1 })
      const dpr = Math.min(MAX_DPR, Math.max(1, devicePixelRatio))
      quiet.value = [box.x * dpr, (innerHeight - box.y) * dpr, box.rx * dpr, box.ry * dpr]
      put(dim, 'opacity', shade.toFixed(3))
      put(dim, 'visibility', shade > 0.002 ? 'visible' : 'hidden')
      const p = scroll.pos
      put(bar, 'transform', `translateX(-50%) scaleY(${(p <= COUNT - 1 ? p / (COUNT - 1) : COUNT - p).toFixed(4)})`)
    }
    raf = requestAnimationFrame(frame)

    const off = useStore.subscribe((a, b) => {
      if (a.section === b.section) return
      whoosh(a.section > b.section)
      history.replaceState(null, '', a.section ? `#${sections[a.section].id}` : location.pathname)
    })
    window.addEventListener('wheel', wheel, { passive: false })
    window.addEventListener('keydown', key)
    window.addEventListener('touchstart', down, { passive: true })
    window.addEventListener('touchmove', move, { passive: true })
    window.addEventListener('touchend', up)
    window.addEventListener('touchcancel', up)
    return () => {
      off()
      cancelAnimationFrame(raf)
      window.removeEventListener('wheel', wheel)
      window.removeEventListener('keydown', key)
      window.removeEventListener('touchstart', down)
      window.removeEventListener('touchmove', move)
      window.removeEventListener('touchend', up)
      window.removeEventListener('touchcancel', up)
    }
  }, [])
}
