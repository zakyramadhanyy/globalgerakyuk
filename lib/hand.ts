import { Bone, BufferAttribute, Matrix4, Quaternion, Vector3 } from 'three'
import { parseModel, type HandPose } from './figure'
import fingers from './hand.json'

/** Joints of the textured hand, thumb first: three hinges and the tip. Same space as FINGERS in rig.mjs. */
export const handJoints = fingers.map((f) => f.p)

/** Reads the layout written by scripts/bake-hand.mjs: a model with texture coordinates at the end. */
export function parseHand(buf: ArrayBuffer) {
  const g = parseModel(buf)
  const nv = g.getAttribute('position').count
  g.setAttribute('uv', new BufferAttribute(new Float32Array(buf, buf.byteLength - nv * 8, nv * 2), 2))
  return g
}

export function realHandBones() {
  const bones = [new Bone()]
  fingers.forEach(({ p }, f) => {
    for (let j = 0; j < 3; j++) {
      const b = new Bone()
      b.position.fromArray(p[j])
      if (j) b.position.sub(new Vector3().fromArray(p[j - 1]))
      ;(j ? bones[f * 3 + j] : bones[0]).add(b)
      bones.push(b)
    }
  })
  return bones
}

const flex = fingers.map((f) => new Vector3().fromArray(f.flex))
const FLEX = [1.2, 1.5, 0.95], THUMB = [0.3, 0.5, 0.7]
const Z = new Vector3(0, 0, 1), q = new Quaternion()

/** Same poses as `poseHand`. The scan is already slightly bent, so that part is taken off first. */
export function poseRealHand(bones: Bone[], { curl, spread }: HandPose) {
  for (let f = 0; f < 5; f++) for (let j = 0; j < 3; j++) {
    const b = bones[1 + f * 3 + j]
    b.quaternion.setFromAxisAngle(flex[f], (curl[f] + 0.04) * (f ? FLEX : THUMB)[j] - fingers[f].rest[j])
    if (!j) b.quaternion.premultiply(q.setFromAxisAngle(Z, (spread - 0.5) * [-0.2, -0.12, 0, 0.1, 0.2][f]))
  }
}

/* ---------- holding a cup ---------- */
export type Cup = { centre: Vector3; radius: (x: number) => number }
/** Half the thickness of each finger, and how much a bone further out is thinner. */
const HALF = [0.1, 0.1, 0.105, 0.1, 0.085], TAPER = [1, 0.95, 0.82]
const palmar = (f: number, j: number) => {
  const p = fingers[f].p
  return new Vector3().fromArray(p[j + 1]).sub(new Vector3().fromArray(p[j])).normalize().cross(flex[f]).negate()
}

/** Spots that press on the cup, in the hand's rest space: place, direction they face, size. */
export const pads = [
  ...[0, 1, 2, 3, 4].flatMap((f) => (f ? [2, 1, 0] : [2, 1]).map((j) => {
    const n = palmar(f, j), at = new Vector3().fromArray(fingers[f].p[j]).lerp(new Vector3().fromArray(fingers[f].p[j + 1]), j === 2 ? 0.6 : 0.5)
    return { f, j, n, at: at.addScaledVector(n, HALF[f] * TAPER[j]), size: j === 2 ? 0.16 : 0.13 }
  })),
  ...[[0.2, 0.95], [-0.02, 0.94], [-0.24, 0.88], [0.24, 0.55], [-0.24, 0.5]].map(([x, y]) => ({ f: -1, j: 0, n: new Vector3(0, 0, 1), at: new Vector3(x, y, 0.13), size: 0.2 })),
]

/**
 * Closes the hand around an upright cup whose axis runs along x. Each finger bends joint by joint until it touches.
 * Returns `set(k)`: 0 is a loose hold just off the glass, 1 a firm grip. Call it with the bones already bound.
 */
export function holdCup(bones: Bone[], cup: Cup) {
  const p = new Vector3(), from = new Vector3()
  const gap = (f: number, j: number) => {
    bones[0].updateWorldMatrix(true, true)
    const tip = p.fromArray(fingers[f].p[j + 1]).sub(from.fromArray(fingers[f].p[j])).applyMatrix4(bones[1 + f * 3 + j].matrixWorld)
    return Math.hypot(tip.y - cup.centre.y, tip.z - cup.centre.z) - cup.radius(tip.x) - HALF[f] * TAPER[j]
  }
  const shut = bones.map(() => new Quaternion()), loose = bones.map(() => new Quaternion())
  const OPEN = [0.24, 0.2, 0.16], FAN = [0, -0.03, 0, 0.06, 0.12]
  for (let f = 1; f < 5; f++) for (let j = 0; j < 3; j++) {
    const i = 1 + f * 3 + j, b = bones[i]
    const bend = (to: Quaternion, a: number) => {
      to.setFromAxisAngle(flex[f], a)
      if (!j) to.premultiply(q.setFromAxisAngle(Z, -FAN[f]))
    }
    let a = -fingers[f].rest[j] - 0.15
    for (; a < 1.7; a += 0.01) { bend(b.quaternion, a); if (gap(f, j) <= 0) break }
    bend(shut[i], a); bend(loose[i], a - OPEN[j])
  }
  // The thumb swings across the palm and rolls, so its pad meets the glass opposite the fingers.
  const basis = (y: Vector3, z: Vector3) => {
    const x = new Vector3().crossVectors(y, z).normalize()
    return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, new Vector3().crossVectors(x, y)))
  }
  const aim = [[0.35, 0.02, 0.93], [0.06, 0.0, 1], [-0.12, 0.62, 0.78]].map((d) => new Vector3().fromArray(d).normalize())
  const parent = new Quaternion()
  aim.forEach((d, j) => {
    const rest = new Vector3().fromArray(fingers[0].p[j + 1]).sub(new Vector3().fromArray(fingers[0].p[j])).normalize()
    const swing = new Quaternion().setFromUnitVectors(rest, d)
    const full = basis(d, new Vector3(0, 1, -0.2)).multiply(basis(rest, palmar(0, j)).invert())
    const world = swing.slerp(full, [0.5, 0.85, 1][j])
    shut[1 + j].copy(parent).invert().multiply(world)
    loose[1 + j].copy(shut[1 + j])
    parent.copy(world)
  })
  loose[1].premultiply(q.setFromAxisAngle(new Vector3(1, 0, 0), 0.2))
  const set = (k: number) => bones.forEach((b, i) => { if (i) b.quaternion.slerpQuaternions(loose[i], shut[i], k) })
  set(1)
  bones[0].updateWorldMatrix(true, true)
  /** Where the pads end up when the grip is firm. */
  const touch = pads.filter(({ f }) => f >= 0).map(({ f, j, at }) => at.clone().sub(from.fromArray(fingers[f].p[j])).applyMatrix4(bones[1 + f * 3 + j].matrixWorld))
  return { set, touch }
}
