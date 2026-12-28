import { sections } from './content'

export const COUNT = sections.length
/** Sharpest the 3D view renders. Higher costs frames on Retina screens for little gain. */
export const MAX_DPR = 1.5
type Jump = { from: number; to: number; p: number; dur: number }

/**
 * The one scroll position everything follows, in sections: 1.5 is halfway from section 1 to 2.
 * COUNT is the start again, so scrolling past the end loops. Written by useNavigation, read each frame.
 */
export const scroll = {
  pos: 0,
  target: 0,
  velocity: 0,
  /** A direct flight to a section that is not next door. */
  jump: null as Jump | null,
}

export const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** Where the visitor is heading, as a section index. */
export const heading = () => (scroll.jump ? scroll.jump.to : Math.round(scroll.target) % COUNT)

export function travel(to: number, dur = 2.8) {
  if (!scroll.jump) {
    const at = Math.round(scroll.target)
    if (Math.abs(to - at) === 1) { scroll.target = to; return }
    if (to === 0 && at === COUNT - 1) { scroll.target = COUNT; return }
  }
  scroll.jump = { from: scroll.pos, to, p: 0, dur }
  scroll.velocity = 0
}

/** How present a section's copy is, 0..1, and how far it has moved past, in sections. */
export function presence(i: number): [number, number] {
  const { jump, pos } = scroll
  if (jump) {
    if (i === jump.to) { const k = smooth(0.4, 0.85, jump.p); return [k, k - 1] }
    if (i === Math.round(jump.from) % COUNT) { const k = smooth(0, 0.25, jump.p); return [1 - k, k * 0.4] }
    return [0, 0]
  }
  let d = pos - i
  if (d > COUNT / 2) d -= COUNT
  return [1 - smooth(0.05, 0.32, Math.abs(d)), d]
}

/** Ellipse around the visible copy, in drawing-buffer pixels from the bottom left. Lines fade inside it. */
export const quiet = { value: [-1e5, -1e5, 1, 1] }
export const box = { x: -1e5, y: -1e5, rx: 1, ry: 1 }
/** The same fade for a point in CSS pixels. */
export const hush = (x: number, y: number) => smooth(0.75, 1.35, Math.hypot((x - box.x) / box.rx, (y - box.y) / box.ry))
