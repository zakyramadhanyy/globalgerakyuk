'use client'
import { useStill } from './useStill'

/** Splits on spaces, or for Chinese on characters, keeping punctuation and Latin words whole. */
const split = (text: string) =>
  /\p{Script=Han}/u.test(text) ? text.match(/[\w ]+[，。：？！]*|.[，。：？！]*/gu)! : text.split(/(?<= )/)

/** A title cut into words, so its section can bring them in one after another. */
export function Words({ text }: { text: string }) {
  if (useStill()) return <>{text}</>
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden>{split(text).map((w, i) => <span key={i} data-word className="inline-block whitespace-pre">{w}</span>)}</span>
    </>
  )
}
