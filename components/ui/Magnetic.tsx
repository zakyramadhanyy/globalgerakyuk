'use client'
import { motion, useMotionValue, useSpring } from 'motion/react'
import type { ReactNode } from 'react'
import { useStill } from './useStill'

export function Magnetic({ children, strength = 0.22, className }: { children: ReactNode; strength?: number; className?: string }) {
  const still = useStill()
  const x = useSpring(useMotionValue(0), { stiffness: 180, damping: 16 })
  const y = useSpring(useMotionValue(0), { stiffness: 180, damping: 16 })
  return (
    <motion.div
      className={className}
      style={{ x, y }}
      onPointerMove={(e) => {
        if (still || e.pointerType !== 'mouse') return
        const r = e.currentTarget.getBoundingClientRect()
        x.set((e.clientX - r.left - r.width / 2) * strength)
        y.set((e.clientY - r.top - r.height / 2) * strength)
      }}
      onPointerLeave={() => { x.set(0); y.set(0) }}
    >
      {children}
    </motion.div>
  )
}
