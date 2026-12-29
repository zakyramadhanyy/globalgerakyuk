import {
  Bone, BufferAttribute, BufferGeometry, Material, Matrix4, Object3D, Quaternion, Skeleton, SkinnedMesh, Vector3,
} from 'three'
import { BODY_BONES, FINGERS } from './rig.mjs'

/** Reads the layout written by scripts/bake-models.mjs. */
export function parseModel(buf: ArrayBuffer) {
  const [nv, ni] = new Uint32Array(buf, 0, 2)
  let o = 8
  const take = <T,>(make: (offset: number) => T, bytes: number) => {
    const a = make(o)
    o += bytes
    return a
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(take((p) => new Float32Array(buf, p, nv * 3), nv * 12), 3))
  g.setAttribute('normal', new BufferAttribute(take((p) => new Int16Array(buf, p, nv * 4), nv * 8), 4, true))
  g.setAttribute('skinIndex', new BufferAttribute(take((p) => new Uint8Array(buf, p, nv * 4), nv * 4), 4))
  g.setAttribute('skinWeight', new BufferAttribute(take((p) => new Uint8Array(buf, p, nv * 4), nv * 4), 4, true))
  g.setIndex(new BufferAttribute(take((p) => new Uint16Array(buf, p, ni), ni * 2), 1))
  return g
}

const v = (p: readonly number[]) => new Vector3(p[0], p[1], p[2])

/* ---------- hand ---------- */
const flexAxis = FINGERS.map((f, i) => {
  const dir = v(f.p[2]).sub(v(f.p[0])).normalize()
  return dir.cross(i ? new Vector3(0, 0, 1) : new Vector3(-0.75, -0.1, 0.55)).normalize()
})
const Z = new Vector3(0, 0, 1)
const q1 = new Quaternion()

export type HandPose = { curl: number[]; spread: number }

export function handBones() {
  const bones = [new Bone()]
  FINGERS.forEach((f, fi) => {
    for (let j = 0; j < 3; j++) {
      const b = new Bone()
      b.position.copy(v(f.p[j]))
      if (j) b.position.sub(v(f.p[j - 1]))
      ;(j ? bones[1 + fi * 3 + j - 1] : bones[0]).add(b)
      bones.push(b)
    }
  })
  return bones
}

const FLEX = [1.25, 1.55, 0.95]
const THUMB = [0.55, 0.6, 0.75]
export function poseHand(bones: Bone[], { curl, spread }: HandPose) {
  for (let f = 0; f < 5; f++) for (let j = 0; j < 3; j++) {
    const b = bones[1 + f * 3 + j]
    b.quaternion.setFromAxisAngle(flexAxis[f], curl[f] * (f ? FLEX : THUMB)[j])
    if (!j) b.quaternion.premultiply(q1.setFromAxisAngle(Z, spread * [-0.25, -0.12, 0, 0.1, 0.22][f]))
  }
}

/* ---------- the shared movement: open, ripple, grip, pinch, open ---------- */
const smooth = (a: number, b: number, t: number) => {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)))
  return x * x * (3 - 2 * x)
}
const bump = (t: number, a: number, b: number, c: number, d: number) => smooth(a, b, t) - smooth(c, d, t)

export type Move = HandPose & { yaw: number; tilt: number; lift: number }
/** Hero hand, person and robot all play this, so the comparison is honest. */
export function heroMove(time: number): Move {
  const t = (time % 9) / 9
  const curl = [0, 1, 2, 3, 4].map((i) => {
    const d = (4 - i) * 0.022
    const ripple = bump(t, 0.08 + d, 0.18 + d, 0.18 + d, 0.3 + d) * (i ? 0.6 : 0.2)
    const grip = bump(t, 0.36 + d, 0.48 + d, 0.56 + d * 0.5, 0.66 + d * 0.5) * (i ? 0.98 : 0.8)
    const pinch = bump(t, 0.72, 0.79, 0.86, 0.94) * [0.75, 0.62, 0.22, 0.12, 0.06][i]
    return 0.07 + ripple + grip + pinch
  })
  return {
    curl,
    spread: 0.5 + 0.6 * bump(t, 0.02, 0.08, 0.32, 0.42) + 0.4 * bump(t, 0.7, 0.78, 0.9, 0.98),
    yaw: Math.sin(t * Math.PI * 2) * 0.35,
    tilt: Math.sin(t * Math.PI * 4) * 0.12,
    lift: Math.sin(t * Math.PI * 2 + 0.6) * 0.5 + 0.5,
  }
}

/* ---------- body ---------- */
const restDir = BODY_BONES.map((b) => v(b.b).sub(v(b.a)).normalize())

export function bodyBones() {
  const bones = BODY_BONES.map((seg) => {
    const b = new Bone()
    b.position.copy(v(seg.a))
    return b
  })
  BODY_BONES.forEach((seg, i) => {
    if (seg.parent < 0) return
    bones[i].position.sub(v(BODY_BONES[seg.parent].a))
    bones[seg.parent].add(bones[i])
  })
  // Wrist anchors, right then left. The hand model hangs from these.
  const wrists = [3, 5].map((i) => {
    const w = new Object3D()
    w.position.copy(v(BODY_BONES[i].b).sub(v(BODY_BONES[i].a)))
    w.scale.set(i === 5 ? -0.11 : 0.11, 0.11, 0.11)
    bones[i].add(w)
    return w
  })
  return { bones, wrists }
}

const qU = new Quaternion(), qF = new Quaternion(), qH = new Quaternion(), m = new Matrix4()
const dU = new Vector3(), dF = new Vector3(), x = new Vector3(), z = new Vector3()

/** Aims an arm by direction. `palm` is where the palm should face. */
export function poseArm(
  rig: ReturnType<typeof bodyBones>, side: 0 | 1, upper: number[], fore: number[], palm: number[],
) {
  const u = side ? 4 : 2
  dU.fromArray(upper).normalize()
  dF.fromArray(fore).normalize()
  qU.setFromUnitVectors(restDir[u], dU)
  qF.setFromUnitVectors(restDir[u + 1], dF)
  rig.bones[u].quaternion.copy(qU)
  rig.bones[u + 1].quaternion.copy(qU).invert().multiply(qF)
  z.fromArray(palm)
  z.addScaledVector(dF, -z.dot(dF)).normalize()
  x.crossVectors(dF, z)
  qH.setFromRotationMatrix(m.makeBasis(x, dF, z))
  rig.wrists[side].quaternion.copy(qF).invert().multiply(qH)
}

/** Upper arm, forearm and palm directions of the shared movement. */
export const heroArm = (move: Move): [number[], number[], number[]] => [
  [-0.62, -0.62 + move.lift * 0.18, 0.42],
  [-0.12 + move.tilt, 0.95, 0.3 + move.lift * 0.12],
  [Math.sin(move.yaw), 0, Math.cos(move.yaw)],
]
export const poseHeroArm = (rig: ReturnType<typeof bodyBones>, move: Move) => poseArm(rig, 0, ...heroArm(move))

export function skinned(geometry: BufferGeometry, material: Material | Material[], bones: Bone[]) {
  const mesh = new SkinnedMesh(geometry, material)
  mesh.add(bones[0])
  mesh.updateMatrixWorld(true)
  mesh.bind(new Skeleton(bones))
  mesh.frustumCulled = false
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}
