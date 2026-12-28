'use client'
import { motion, useMotionValue, useSpring } from 'motion/react'
import { useEffect, useState } from 'react'
import { useStill } from './useStill'

export function Cursor() {
  const still = useStill()
  const [on, setOn] = useState(false)
  const [hot, setHot] = useState(false)
  const x = useMotionValue(-100), y = useMotionValue(-100)
  const sx = useSpring(x, { stiffness: 320, damping: 30 }), sy = useSpring(y, { stiffness: 320, damping: 30 })
  useEffect(() => {
    if (still || !matchMedia('(hover: hover) and (pointer: fine)').matches) return
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      if (x.get() === -100) { sx.jump(e.clientX); sy.jump(e.clientY) }
      x.set(e.clientX); y.set(e.clientY)
      setOn(true)
      document.documentElement.classList.add('has-cursor')
      setHot(!!(e.target as Element).closest?.('button, a, input'))
    }
    const leave = () => setOn(false)
    window.addEventListener('pointermove', move)
    document.documentElement.addEventListener('pointerleave', leave)
    return () => {
      window.removeEventListener('pointermove', move)
      document.documentElement.removeEventListener('pointerleave', leave)
      document.documentElement.classList.remove('has-cursor')
    }
  }, [still, x, y, sx, sy])
  if (still) return null
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-50" style={{ opacity: on ? 1 : 0 }}>
      <motion.div className="absolute" style={{ x: sx, y: sy }}>
        <motion.div className="-ml-5 -mt-5 size-10 rounded-full border border-ink/70" animate={{ scale: hot ? 1.45 : 1, backgroundColor: hot ? 'rgba(45,184,75,.2)' : 'rgba(45,184,75,0)' }} />
      </motion.div>
      <motion.div className="absolute" style={{ x, y }}><div className="-ml-[3px] -mt-[3px] size-1.5 rounded-full bg-ink" /></motion.div>
    </div>
  )
}
