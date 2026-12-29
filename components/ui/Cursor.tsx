'use client'
import { useRef } from 'react'
import { gsap, useGSAP } from '@/lib/gsap'
import { useStill } from './useStill'

export function Cursor() {
  const still = useStill()
  const box = useRef<HTMLDivElement>(null), ring = useRef<HTMLDivElement>(null), dot = useRef<HTMLDivElement>(null)
  useGSAP(() => {
    if (still || !matchMedia('(hover: hover) and (pointer: fine)').matches) return
    const rx = gsap.quickTo(ring.current, 'x', { duration: 0.35, ease: 'power3' }), ry = gsap.quickTo(ring.current, 'y', { duration: 0.35, ease: 'power3' })
    const place = gsap.quickSetter(dot.current, 'css') as (v: object) => void
    const grow = gsap.to(ring.current!.firstElementChild, { scale: 1.45, backgroundColor: 'rgba(45,184,75,.2)', duration: 0.3, ease: 'power2.out', paused: true })
    let seen = false
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      if (seen) { rx(e.clientX); ry(e.clientY) } else { rx(e.clientX, e.clientX); ry(e.clientY, e.clientY) }
      seen = true
      place({ x: e.clientX, y: e.clientY })
      box.current!.style.opacity = '1'
      document.documentElement.classList.add('has-cursor')
      if ((e.target as Element).closest?.('button, a, input')) grow.play()
      else grow.reverse()
    }
    const leave = () => { box.current!.style.opacity = '0' }
    window.addEventListener('pointermove', move)
    document.documentElement.addEventListener('pointerleave', leave)
    return () => {
      window.removeEventListener('pointermove', move)
      document.documentElement.removeEventListener('pointerleave', leave)
      document.documentElement.classList.remove('has-cursor')
    }
  }, { dependencies: [still], revertOnUpdate: true })
  if (still) return null
  return (
    <div ref={box} aria-hidden className="pointer-events-none fixed inset-0 z-50" style={{ opacity: 0 }}>
      <div ref={ring} className="absolute"><div className="-ml-5 -mt-5 size-10 rounded-full border border-ink/70" style={{ backgroundColor: 'rgba(45,184,75,0)' }} /></div>
      <div ref={dot} className="absolute"><div className="-ml-[3px] -mt-[3px] size-1.5 rounded-full bg-ink" /></div>
    </div>
  )
}
