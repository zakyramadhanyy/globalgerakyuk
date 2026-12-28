'use client'
import { useFrame, useThree } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import {
  CapsuleGeometry, CylinderGeometry, DoubleSide, Group, LatheGeometry, Mesh, Object3D, Plane, SphereGeometry, TorusGeometry, Vector2, Vector3, type Material,
} from 'three'
import { BODY_BONES, FINGERS } from '@/lib/rig.mjs'
import { bodyBones, handBones, heroMove, poseArm, poseHand, poseHeroArm } from '@/lib/figure'
import { presence } from '@/lib/scroll'
import { spots } from '@/lib/stations'
import { reducedMotion, useStore } from '@/lib/store'
import { clay, cloneThemed, shared } from './materials'
import { isLive, Pedestal } from './parts'
import { usePerson } from './Person'

const up = new Vector3(0, 1, 0), d = new Vector3()

function robotParts(plane: Plane) {
  const clip = <T extends Material>(m: T) => Object.assign(cloneThemed(m), { clippingPlanes: [plane], clipShadows: true })
  const shell = clip(shared.white)
  const dark = clip(shared.deep)
  const metal = clip(shared.metal)
  const glow = clip(shared.line)
  const visor = clip(shared.ink)
  const rig = bodyBones()
  const add = (parent: Object3D, geo: Mesh['geometry'], mat: Material, pos: number[], scale?: number[], rot?: number[]) => {
    const m = new Mesh(geo, mat)
    m.position.set(pos[0], pos[1], pos[2])
    if (scale) m.scale.set(scale[0], scale[1], scale[2])
    if (rot) m.rotation.set(rot[0], rot[1], rot[2])
    m.castShadow = true
    m.frustumCulled = false
    parent.add(m)
    return m
  }
  /** Capsule from the parent's origin along `to`. */
  const strut = (parent: Object3D, to: number[], r: number, mat: Material, from = 0.12, until = 0.88) => {
    d.set(to[0], to[1], to[2])
    const len = d.length()
    const m = add(parent, new CapsuleGeometry(r, Math.max(0.001, len * (until - from) - r * 2), 8, 24), mat, [0, 0, 0])
    m.position.copy(d).multiplyScalar((from + until) / 2)
    m.quaternion.setFromUnitVectors(up, d.normalize())
    return m
  }

  // Torso: bone origin is at y = 0.8.
  const t = rig.bones[0]
  const profile = [[0, 0.17], [0.12, 0.175], [0.165, 0.23], [0.192, 0.36], [0.185, 0.47], [0.15, 0.555], [0.085, 0.6], [0, 0.61]]
  const chest = new LatheGeometry(new CatmullPoints(profile).points, 64)
  add(t, chest, shell, [0, 0, 0], [1.04, 1, 0.78])
  add(t, new CylinderGeometry(0.1, 0.115, 0.26, 40), dark, [0, 0.07, 0], [1.1, 1, 0.85])
  for (const y of [-0.01, 0.05, 0.11]) add(t, new TorusGeometry(0.113, 0.009, 10, 48), metal, [0, y, 0], [1.1, 0.85, 1], [Math.PI / 2, 0, 0])
  add(t, new CylinderGeometry(0.044, 0.044, 0.02, 40), glow, [0, 0.38, 0.146], undefined, [Math.PI / 2 - 0.05, 0, 0])
  add(t, new TorusGeometry(0.056, 0.009, 12, 48), metal, [0, 0.38, 0.146], undefined, [-0.05, 0, 0])
  add(t, new CylinderGeometry(0.043, 0.05, 0.16, 32), dark, [0, 0.66, 0])

  add(t, new CapsuleGeometry(0.045, 0.32, 8, 24), metal, [0, 0.555, -0.01], undefined, [0, 0, Math.PI / 2])

  // Head: bone origin is at y = 1.52.
  const h = rig.bones[1]
  const skull = new SphereGeometry(0.113, 48, 36)
  add(h, skull, shell, [0, 0.17, 0], [0.92, 1.22, 1.04])
  add(h, skull, visor, [0, 0.172, 0.014], [0.86, 0.86, 1])
  for (const x of [-0.034, 0.034]) add(h, new CapsuleGeometry(0.0075, 0.02, 6, 12), glow, [x, 0.182, 0.123], undefined, [0, 0, Math.PI / 2])
  for (const x of [-0.104, 0.104]) add(h, new CylinderGeometry(0.032, 0.032, 0.02, 32), metal, [x, 0.165, 0], undefined, [0, 0, Math.PI / 2])

  // Arms and hands.
  const hands = [2, 4].map((u, side) => {
    const [a, b] = [BODY_BONES[u], BODY_BONES[u + 1]]
    const upper = a.b.map((v, i) => v - a.a[i])
    const fore = b.b.map((v, i) => v - b.a[i])
    add(rig.bones[u], new SphereGeometry(0.068, 32, 24), dark, [0, 0, 0])
    add(rig.bones[u], new SphereGeometry(0.079, 32, 20, 0, 7, 0, 1.45), shell, [side ? 0.006 : -0.006, 0.01, 0], undefined, [0, 0, side ? -0.7 : 0.7])
    strut(rig.bones[u], upper, 0.028, metal, 0, 1)
    strut(rig.bones[u], upper, 0.047, shell, 0.22, 0.84)
    add(rig.bones[u + 1], new SphereGeometry(0.045, 24, 20), dark, [0, 0, 0])
    strut(rig.bones[u + 1], fore, 0.022, metal, 0, 1)
    strut(rig.bones[u + 1], fore, 0.042, shell, 0.16, 0.86)
    const ring = add(rig.bones[u + 1], new TorusGeometry(0.031, 0.004, 8, 32), glow, fore.map((v) => v * 0.93))
    ring.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), d.set(fore[0], fore[1], fore[2]).normalize())

    const bones = handBones()
    rig.wrists[side].add(bones[0])
    add(bones[0], new SphereGeometry(0.2, 24, 18), dark, [0, 0, 0])
    add(bones[0], new CapsuleGeometry(0.3, 0.3, 10, 28), shell, [-0.02, 0.5, -0.03], [1.25, 1, 0.5])
    add(bones[0], new CapsuleGeometry(0.22, 0.26, 10, 28), dark, [-0.02, 0.48, 0.06], [1.25, 1, 0.5])
    FINGERS.forEach((f, fi) => {
      for (let j = 0; j < 3; j++) {
        const bone = bones[1 + fi * 3 + j]
        const seg = f.p[j + 1].map((v, i) => v - f.p[j][i])
        add(bone, new SphereGeometry(f.r[j] * 0.95, 18, 14), j ? metal : dark, [0, 0, 0])
        strut(bone, seg, f.r[j] * 0.92, j === 2 ? dark : shell, 0.16, j === 2 ? 1.12 : 0.9)
      }
    })
    return bones
  })
  poseArm(rig, 1, [0.26, -1, 0.02], [0.08, -1, 0.22], [-1, 0, 0.2])
  poseHand(hands[1], { curl: [0.25, 0.22, 0.28, 0.33, 0.38], spread: 0.1 })
  return { rig, hands }
}

class CatmullPoints {
  points: Vector2[]
  constructor(p: number[][]) {
    // Chaikin smoothing keeps the shell silhouette soft.
    let pts = p.map(([x, y]) => new Vector2(x, y))
    for (let k = 0; k < 3; k++) {
      const next = [pts[0]]
      for (let i = 0; i < pts.length - 1; i++) next.push(pts[i].clone().lerp(pts[i + 1], 0.25), pts[i].clone().lerp(pts[i + 1], 0.75))
      next.push(pts[pts.length - 1])
      pts = next
    }
    this.points = pts
  }
}

/** Person left of the wipe, robot right of it, one movement for both. */
export function Humanoid() {
  const root = useRef<Group>(null)
  const sheet = useRef<Group>(null)
  const camera = useThree((s) => s.camera)
  const time = useRef(0)
  const wipe = useRef(0.5)
  const planes = useMemo(() => ({ person: new Plane(), robot: new Plane() }), [])
  const person = usePerson(() => Object.assign(clay(), { clippingPlanes: [planes.person], clipShadows: true }))
  const robot = useMemo(() => robotParts(planes.robot), [planes])
  const v = useMemo(() => ({ right: new Vector3(), at: new Vector3() }), [])

  useFrame((_, dt) => {
    // The divider only reads face on, so it folds away as the camera leaves.
    const face = presence(4)[0]
    if (sheet.current) {
      sheet.current.visible = face > 0.01 && wipe.current > 0.03 && wipe.current < 0.97
      sheet.current.scale.y = Math.max(0.001, face)
    }
    if (!isLive(4)) return
    const still = reducedMotion()
    time.current += still ? 0 : Math.min(dt, 0.05)
    const mv = heroMove(still ? 2.2 : time.current)
    for (const [rig, hand] of [[person.rig, person.hands[0]], [robot.rig, robot.hands[0]]] as const) {
      poseHeroArm(rig, mv)
      poseHand(hand, mv)
      rig.bones[1].rotation.set(0.06 + mv.tilt * 0.2, -0.16 + mv.yaw * 0.4, 0)
    }
    wipe.current = still ? useStore.getState().wipe : wipe.current + (useStore.getState().wipe - wipe.current) * (1 - Math.exp(-10 * dt))
    v.right.set(1, 0, 0).applyQuaternion(camera.quaternion).setY(0).normalize()
    v.at.set(...spots.humanoid).addScaledVector(v.right, (wipe.current - 0.5) * 3.3 - 0.12)
    planes.robot.setFromNormalAndCoplanarPoint(v.right, v.at)
    planes.person.setFromNormalAndCoplanarPoint(v.right.clone().negate(), v.at)
    if (sheet.current && root.current) {
      sheet.current.position.copy(root.current.worldToLocal(v.at.setY(2.05)))
      sheet.current.rotation.y = Math.atan2(-v.right.z, v.right.x) + Math.PI / 2 - root.current.rotation.y
    }
  })

  return (
    <group ref={root} position={spots.humanoid} rotation-y={-0.2}>
      <Pedestal r={1.15} h={0.4} />
      <group scale={2.45} position-y={-1.42}>
        <primitive object={person.mesh} />
        <primitive object={robot.rig.bones[0]} />
      </group>
      <group ref={sheet} position-y={2.05}>
        <mesh>
          <planeGeometry args={[1.9, 3.1]} />
          <meshBasicMaterial color="#2db84b" transparent opacity={0.12} side={DoubleSide} depthWrite={false} toneMapped={false} />
        </mesh>
        {[0.95].map((z) => (
          <mesh key={z} position-x={z} material={shared.line}><cylinderGeometry args={[0.009, 0.009, 3.1, 8]} /></mesh>
        ))}
      </group>
    </group>
  )
}
