import { CatmullRomCurve3, CubicBezierCurve3, Vector3 } from 'three'
import { COUNT, smooth } from './scroll'
import { spots } from './stations'

// Centre and ring radius of every stage. The line flows onto each ring, round it, and off again.
const [cx, , cz] = spots.collection
const stages = [
  { at: spots.hero, r: 1.334 }, { at: [cx - 0.75, 0, cz], r: 1.276 }, { at: spots.tactile, r: 1.566 },
  { at: spots.qa, r: 2.75 }, { at: spots.humanoid, r: 1.334 }, { at: spots.privacy, r: 1.218 },
]
const N = stages.length, TAU = Math.PI * 2
export const LINE_Y = 0.022, STEPS = 2200

/** One closed path with no corners, plus how far along it each section sits. */
function route() {
  const turn = (a: number) => ((a % TAU) + TAU) % TAU
  const toward = (i: number, j: number, sign: number, bend = 0.3) => {
    const a = stages[i], b = stages[(j + N) % N]
    const dx = b.at[0] - a.at[0], dz = b.at[2] - a.at[2]
    // The point on the ring whose tangent aims a little wide of the other stage, for a rounder bend.
    return Math.atan2(dz, dx) + sign * (Math.acos(a.r / Math.hypot(dx, dz)) + bend)
  }
  const on = (i: number, a: number) => new Vector3(stages[i].at[0] + Math.cos(a) * stages[i].r, LINE_Y, stages[i].at[2] + Math.sin(a) * stages[i].r)
  const along = (a: number) => new Vector3(Math.sin(a), 0, -Math.cos(a))
  const pts: Vector3[] = [], marks: number[] = []
  let len = 0
  const push = (p: Vector3) => {
    const q = pts[pts.length - 1]
    const d = q ? q.distanceTo(p) : 1
    if (d < 0.02) return
    if (q) len += d
    pts.push(p)
  }
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N
    // Leaves the first stage in a wider arc, so it passes below the opening line.
    const out = toward(i, i + 1, 1, i ? 0.3 : -0.45), into = toward(j, i, -1)
    const a = on(i, out), b = on(j, into), h = a.distanceTo(b) * 0.38
    const c = new CubicBezierCurve3(a, a.clone().addScaledVector(along(out), h), b.clone().addScaledVector(along(into), -h), b)
    c.getSpacedPoints(90).forEach(push)
    const sweep = turn(into - toward(j, j + 1, 1, j ? 0.3 : -0.45)), start = len
    const n = Math.ceil(sweep * stages[j].r / 0.12)
    for (let k = 1; k <= n; k++) push(on(j, into - (sweep * k) / n))
    marks.push((start + len) / 2)
  }
  if (pts[0].distanceTo(pts[pts.length - 1]) < 0.05) pts.pop()
  const curve = new CatmullRomCurve3(pts, true, 'centripetal')
  curve.arcLengthDivisions = STEPS * 2
  const m = marks.map((x) => x / len) // collection, tactile, qa, humanoid, privacy, hero
  const lead = m[0] * 0.55
  // Results and Contact look at the whole floor, so they sit between stages.
  const reach = [lead, m[0], m[1], m[2], m[3], (m[3] + m[4]) / 2, m[4], (m[4] + m[5]) / 2, 1 + lead]
  return { curve, reach }
}


let made: ReturnType<typeof route> | null = null
export const theRoute = () => (made ??= route())

/** How far along the path the line has been drawn at a scroll position. Goes past 1 on the way back to the start. */
export function headAt(pos: number) {
  const { reach } = theRoute()
  const p = Math.min(pos, COUNT - 0.0001), i = Math.floor(p)
  return reach[i] + (reach[i + 1] - reach[i]) * smooth(0, 1, p - i)
}
export const pathPoint = (u: number, out: Vector3) => theRoute().curve.getPointAt(u % 1, out)
