'use client'
import { motion } from 'motion/react'
import { useStill } from './useStill'

/** Splits on spaces, or for Chinese on characters, keeping punctuation and Latin words whole. */
const split = (text: string) =>
  /\p{Script=Han}/u.test(text) ? text.match(/[\w ]+[，。：？！]*|.[，。：？！]*/gu)! : text.split(/(?<= )/)

/** Words resolve out of a blur one after another. */
export function Words({ text, show, delay = 0 }: { text: string; show: boolean; delay?: number }) {
  const still = useStill()
  if (still) return <>{text}</>
  const words = split(text)
  const each = Math.min(0.055, 0.9 / words.length)
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {words.map((w, i) => (
          <motion.span
            key={i}
            className="inline-block whitespace-pre"
            initial={false}
            animate={show ? { opacity: 1, filter: 'blur(0px)', y: 0 } : { opacity: 0, filter: 'blur(10px)', y: -16 }}
            transition={{ duration: show ? 0.7 : 0.25, delay: show ? delay + i * each : 0, ease: [0.22, 1, 0.36, 1] }}
          >
            {w}
          </motion.span>
        ))}
      </span>
    </>
  )
}
