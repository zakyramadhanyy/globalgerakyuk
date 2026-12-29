import { Bone, BufferAttribute, BufferGeometry, Matrix4, Quaternion, Vector3 } from 'three'
import { heroArm, type HandPose, type Move } from './figure'
import main from './human.json'

/** Reads the layout written by scripts/bake-human.mjs. Material groups: body, head, hair. */
export function parseHuman(buf: ArrayBuffer) {
  const [nv, ...parts] = new Uint32Array(buf, 0, 4)
  const g = new BufferGeometry()
  let o = 16
  const next = (bytes: number) => (o += bytes) - bytes
  g.setAttribute('position', new BufferAttribute(new Float32Array(buf, next(nv * 12), nv * 3), 3))
  g.setAttribute('uv', new BufferAttribute(new Float32Array(buf, next(nv * 8), nv * 2), 2))
  g.setAttribute('normal', new BufferAttribute(new Int16Array(buf, next(nv * 8), nv * 4), 4, true))
  g.setAttribute('skinIndex', new BufferAttribute(new Uint8Array(buf, next(nv * 4), nv * 4), 4))
  g.setAttribute('skinWeight', new BufferAttribute(new Uint8Array(buf, next(nv * 4), nv * 4), 4, true))
  const ni = parts.reduce((a, b) => a + b)
  g.setIndex(new BufferAttribute(new Uint16Array(buf, next(ni * 2), ni), 1))
  let start = 0
  parts.forEach((count, i) => { g.addGroup(start, count, i); start += count })
  return g
}

export type Joint = { name: string; parent: number; at: number[] }

const basis = (x: Vector3, y: Vector3, z: Vector3) => new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z))
const FLEX = [1.2, 1.5, 0.95], THUMB = [0.35, 0.5, 0.7]
const qU = new Quaternion(), qF = new Quaternion(), qH = new Quaternion(), q = new Quaternion()
const dU = new Vector3(), dF = new Vector3(), x = new Vector3(), z = new Vector3(), m = new Matrix4()

export function humanRig(joints: Joint[] = main) {
  const at = (n: string) => new Vector3().fromArray(joints.find((j) => j.name === n)!.at)
  const dir = (a: string, b: string) => at(b).sub(at(a)).normalize()

  /** Rest directions of one arm. The palm normal comes from the knuckles, so both hands bend the right way. */
  const arms = (['R', 'L'] as const).map((s) => {
    const y = dir(`hand${s}`, `f20${s}`)
    const thumb = dir(`f40${s}`, `f10${s}`)
    thumb.addScaledVector(y, -thumb.dot(y)).normalize()
    const palm = new Vector3().crossVectors(thumb, y).multiplyScalar(s === 'R' ? 1 : -1)
    const flex = [0, 1, 2, 3, 4].map((f) => dir(`f${f}0${s}`, `f${f}2${s}`).cross(
      f ? palm : new Vector3().addScaledVector(thumb, -0.75).addScaledVector(y, -0.1).addScaledVector(palm, 0.55),
    ).normalize())
    return {
      s, palm, flex, side: s === 'R' ? 1 : -1,
      upper: dir(`upper${s}`, `fore${s}`), fore: dir(`fore${s}`, `hand${s}`),
      hand: basis(new Vector3().crossVectors(y, palm), y, palm).invert(),
    }
  })

  const bones = joints.map((j) => {
    const b = new Bone()
    b.position.fromArray(j.at)
    if (j.parent >= 0) b.position.sub(new Vector3().fromArray(joints[j.parent].at))
    return b
  })
  joints.forEach((j, i) => { if (j.parent >= 0) bones[j.parent].add(bones[i]) })
  const bone = Object.fromEntries(joints.map((j, i) => [j.name, bones[i]])) as Record<string, Bone>
  const lid = bone.lidR.position.y - 0.002

  /** Same directions as `poseArm`, on this skeleton. 0 = right, 1 = left. */
  const arm = (side: 0 | 1, upper: number[], fore: number[], palm: number[]) => {
    const a = arms[side]
    dU.fromArray(upper).normalize()
    dF.fromArray(fore).normalize()
    qU.setFromUnitVectors(a.upper, dU)
    // The forearm bends from where the upper arm left it, so the elbow does not twist.
    qF.setFromUnitVectors(x.copy(a.fore).applyQuaternion(qU), dF).multiply(qU)
    bone[`upper${a.s}`].quaternion.copy(qU)
    bone[`fore${a.s}`].quaternion.copy(qU).invert().multiply(qF)
    z.fromArray(palm)
    z.addScaledVector(dF, -z.dot(dF)).normalize()
    x.crossVectors(dF, z)
    qH.setFromRotationMatrix(m.makeBasis(x, dF, z)).multiply(a.hand)
    const wrist = bone[`hand${a.s}`].quaternion.copy(qF).invert().multiply(qH)
    // The forearm takes up most of the wrist's roll, as a real one does.
    const roll = 2 * Math.atan2(wrist.x * a.fore.x + wrist.y * a.fore.y + wrist.z * a.fore.z, wrist.w)
    bone[`twist${a.s}`].quaternion.setFromAxisAngle(a.fore, Math.atan2(Math.sin(roll), Math.cos(roll)) * 0.9)
  }
  const hand = (side: 0 | 1, { curl, spread }: HandPose) => {
    const a = arms[side]
    for (let f = 0; f < 5; f++) for (let j = 0; j < 3; j++) {
      const b = bone[`f${f}${j}${a.s}`]
      // The model's own rest pose is already slightly curled.
      b.quaternion.setFromAxisAngle(a.flex[f], (curl[f] - 0.16) * (f ? FLEX : THUMB)[j])
      if (!j) b.quaternion.premultiply(q.setFromAxisAngle(a.palm, a.side * spread * [-0.2, -0.12, 0, 0.1, 0.2][f]))
    }
  }

  // A blink every few seconds, never on a steady beat.
  const blink = (time: number) => {
    const t = (time + Math.sin(time * 0.37) * 0.9) % 3.9
    const shut = t < 0.18 ? Math.sin((t / 0.18) * Math.PI) : 0
    bone.lidR.position.y = bone.lidL.position.y = lid - shut * 0.011
  }
  const look = (down: number, side: number) => {
    bone.neck.rotation.set(down * 0.4, side * 0.4, 0)
    bone.head.rotation.set(down * 0.6, side * 0.6, 0)
  }

  return {
    bones, arm, hand, blink, look,
    /** Lowers the left arm. Call once the mesh is bound, or the skin would take this as its rest shape. */
    rest() {
      arm(1, [0.2, -1, 0], [0.1, -1, 0.2], [-1, 0, 0.1])
      hand(1, { curl: [0.25, 0.3, 0.36, 0.4, 0.44], spread: 0.1 })
    },
    play(move: Move, time: number) {
      arm(0, ...heroArm(move))
      hand(0, move)
      bone.neck.rotation.set(0.02 + move.tilt * 0.08, -0.06 + move.yaw * 0.15, 0)
      bone.head.rotation.set(0.04 + move.tilt * 0.12, -0.1 + move.yaw * 0.25, 0)
      blink(time)
    },
  }
}
