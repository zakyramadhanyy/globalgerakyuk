'use client'
import { useRef, type ReactNode } from 'react'
import { gsap, useGSAP } from '@/lib/gsap'
import { useStill } from './useStill'

export function Magnetic({ children, strength = 0.22, className }: { children: ReactNode; strength?: number; className?: string }) {
  const still = useStill()
  const ref = useRef<HTMLDivElement>(null)
  const { contextSafe } = useGSAP({ scope: ref })
  const pull = contextSafe((x: number, y: number, ease: string, duration: number) => gsap.to(ref.current, { x, y, ease, duration, overwrite: true }))
  return (
    <div
      ref={ref}
      className={className}
      onPointerMove={(e) => {
        if (still || e.pointerType !== 'mouse') return
        const r = e.currentTarget.getBoundingClientRect()
        pull((e.clientX - r.left - r.width / 2) * strength, (e.clientY - r.top - r.height / 2) * strength, 'power3', 0.5)
      }}
      onPointerLeave={() => pull(0, 0, 'elastic.out(1, 0.5)', 0.9)}
    >
      {children}
    </div>
  )
}
