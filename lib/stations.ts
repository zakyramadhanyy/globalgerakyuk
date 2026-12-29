import { Vector3 } from 'three'

export type V3 = [number, number, number]
type Shot = {
  /** Point the camera looks at. */
  at: V3
  /** Degrees around y, 0 = from +z. */
  az: number
  /** Degrees above the horizon. */
  el: number
  dist: number
  /** How far right of centre the subject sits on desktop, as a fraction of width. */
  shift: number
  /** Portrait screens: subject width, height and drop below `at`, as shares of the camera distance times that distance. */
  fit?: V3
}

export const spots = {
  hero: [0, 0, 0],
  collection: [-11, 0, -6],
  tactile: [8, 0, -11],
  qa: [13, 0, 3],
  humanoid: [-9, 0, 8],
  privacy: [2, 0, 13],
} satisfies Record<string, V3>

const near = (s: V3, y: number, dx = 0): V3 => [s[0] + dx, y, s[2]]

/** One shot per entry in `sections`. */
export const shots: Shot[] = [
  { at: near(spots.hero, 1.68), az: -30, el: 24, dist: 10.4, shift: 0.15, fit: [6.1, 9.3, 0.9] },
  { at: near(spots.collection, 1.75), az: 14, el: 19, dist: 11.6, shift: 0.1, fit: [8.1, 8.8, 0.46] },
  { at: near(spots.tactile, 1.2), az: -12, el: 24, dist: 9.8, shift: 0.17, fit: [6.9, 6.9, 1.2] },
  { at: near(spots.qa, 1.5), az: 24, el: 21, dist: 11.6, shift: 0.13, fit: [7.9, 5.8, 1.3] },
  { at: near(spots.humanoid, 1.66), az: -14, el: 18, dist: 10, shift: 0.17, fit: [6.7, 8.2, 1.1] },
  { at: near(spots.hero, 1), az: -52, el: 38, dist: 19, shift: 0 },
  { at: near(spots.privacy, 1.6), az: 10, el: 19, dist: 10.9, shift: 0.16, fit: [8.3, 8.5, 0.43] },
  { at: near(spots.hero, 1), az: -10, el: 36, dist: 17, shift: 0 },
]

/** Portrait framing: the subject fills the space between the header and the top of the copy, both given as fractions of height. */
export function portrait(shot: Shot, aspect: number, top: number, bottom: number) {
  if (!shot.fit) return null
  const [wide, tall, drop] = shot.fit
  const dist = Math.max(tall / (bottom - top), wide / (aspect * 0.95))
  return { dist, lift: 0.5 + drop / dist - (top + bottom) / 2 }
}

export function cameraPosition(shot: Shot, aspect: number, dist?: number, out = new Vector3()) {
  const a = (shot.az * Math.PI) / 180
  const e = (shot.el * Math.PI) / 180
  const d = dist ?? shot.dist * (aspect < 1 ? Math.min(1.5, 0.72 / aspect) : Math.max(1, 1.5 / aspect))
  return out.set(
    shot.at[0] + Math.sin(a) * Math.cos(e) * d,
    shot.at[1] + Math.sin(e) * d,
    shot.at[2] + Math.cos(a) * Math.cos(e) * d,
  )
}
