'use client'
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import {
  BufferAttribute, BufferGeometry, Group, InstancedMesh, MathUtils, Object3D, ShaderMaterial, SkinnedMesh, Vector3,
} from 'three'
import { MAX_DPR } from '@/lib/scroll'
import { handBones, heroMove, poseHand, skinned } from '@/lib/figure'
import { reducedMotion, useStore } from '@/lib/store'
import { dissolveMaterial, shared, theme } from './materials'
import { isLive, Pedestal, useModel } from './parts'
import { FINGERS } from '@/lib/rig.mjs'

const COUNT = 1700
const p = new Vector3(), q = new Vector3(), o = new Object3D(), up = new Vector3(0, 1, 0)

/** The recorded hand: solid, then motion points, then solid again. */
export function Hero() {
  const geometry = useModel('hand')
  const root = useRef<Group>(null)
  const inner = useRef<Group>(null)
  const joints = useRef<InstancedMesh>(null)
  const links = useRef<InstancedMesh>(null)
  const time = useRef(0)

  const rig = useMemo(() => {
    const bones = handBones()
    const { mat, sweep } = dissolveMaterial()
    const mesh: SkinnedMesh = skinned(geometry, mat, bones)
    const pos = geometry.getAttribute('position')
    const pick = Array.from({ length: COUNT }, (_, i) => Math.floor(((i + 0.5) * pos.count) / COUNT))
    const cloud = new BufferGeometry()
    cloud.setAttribute('position', new BufferAttribute(new Float32Array(COUNT * 3), 3))
    cloud.setAttribute('rest', new BufferAttribute(new Float32Array(pick.map((i) => pos.getY(i))), 1))
    const dots = new ShaderMaterial({
      uniforms: { sweep, dark: theme, dpr: { value: Math.min(window.devicePixelRatio, MAX_DPR) } },
      vertexShader: `attribute float rest; uniform float sweep; uniform float dpr; varying float a;
        void main() {
          float past = rest - sweep;
          a = smoothstep(-0.02, 0.12, past);
          vec3 q = position + normalize(position + vec3(0.001)) * exp(-past * past * 30.0) * 0.12;
          vec4 mv = modelViewMatrix * vec4(q, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = dpr * 38.0 / -mv.z;
        }`,
      fragmentShader: `varying float a; uniform float dark;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          gl_FragColor = vec4(mix(vec3(0.008, 0.2, 0.03), vec3(0.12, 1.5, 0.28), dark), a * smoothstep(0.5, 0.3, d) * 0.9);
        }`,
      transparent: true, depthWrite: false,
    })
    return { bones, mesh, sweep, pick, cloud, dots }
  }, [geometry])

  useFrame(({ pointer }, dt) => {
    if (!isLive(0, 5, 7) || !root.current) return
    const still = reducedMotion()
    time.current += still ? 0 : Math.min(dt, 0.05)
    const t = still ? 2.2 : time.current
    const mv = heroMove(t)
    poseHand(rig.bones, mv)
    const g = root.current
    const follow = useStore.getState().section === 0 && !still
    g.rotation.y = MathUtils.damp(g.rotation.y, -0.45 + mv.yaw * 0.5 + (follow ? pointer.x * 0.55 : 0), 3, dt)
    g.rotation.x = MathUtils.damp(g.rotation.x, follow ? -pointer.y * 0.07 : 0, 3, dt)
    g.rotation.z = mv.tilt * 0.25
    // 13 s: hold solid, travel down to the wrist, hold as points, return.
    const s = (t % 13) / 13
    const k = MathUtils.smoothstep(s, 0.14, 0.42) - MathUtils.smoothstep(s, 0.72, 0.94)
    rig.sweep.value = still ? 0.9 : MathUtils.lerp(2.4, -0.75, k)

    rig.mesh.updateMatrixWorld(true)
    rig.mesh.skeleton.update()
    const pos = geometry.getAttribute('position')
    const out = rig.cloud.getAttribute('position') as BufferAttribute
    for (let i = 0; i < COUNT; i++) {
      p.fromBufferAttribute(pos, rig.pick[i])
      rig.mesh.applyBoneTransform(rig.pick[i], p)
      out.setXYZ(i, p.x, p.y, p.z)
    }
    out.needsUpdate = true

    // 21 landmarks and the lines between them, shown only where the skin has gone.
    let n = 0, l = 0
    const jm = joints.current!, lm = links.current!
    const inv = inner.current!.matrixWorld.clone().invert()
    const show = (y: number) => MathUtils.smoothstep(y - rig.sweep.value, -0.02, 0.18)
    FINGERS.forEach((f, fi) => {
      q.set(0, 0, 0)
      let prev = show(0)
      for (let j = 0; j < 4; j++) {
        const b = rig.bones[1 + fi * 3 + Math.min(j, 2)]
        if (j < 3) p.setFromMatrixPosition(b.matrixWorld)
        else p.set(f.p[3][0] - f.p[2][0], f.p[3][1] - f.p[2][1], f.p[3][2] - f.p[2][2]).applyMatrix4(b.matrixWorld)
        p.applyMatrix4(inv)
        const k2 = show(f.p[j][1])
        o.position.copy(p); o.quaternion.identity(); o.scale.setScalar(k2 + 1e-4); o.updateMatrix(); jm.setMatrixAt(n++, o.matrix)
        const len = p.distanceTo(q)
        o.position.lerpVectors(p, q, 0.5)
        o.quaternion.setFromUnitVectors(up, p.clone().sub(q).normalize())
        o.scale.set(Math.min(k2, prev) + 1e-4, len, Math.min(k2, prev) + 1e-4); o.updateMatrix(); lm.setMatrixAt(l++, o.matrix)
        prev = k2
        q.copy(p)
      }
    })
    jm.instanceMatrix.needsUpdate = lm.instanceMatrix.needsUpdate = true
  })

  return (
    <group>
      <Pedestal r={1.15} h={0.32} />
      <group ref={root} position-y={0.3}><group ref={inner} position-y={1.72} scale={0.98}>
        <primitive object={rig.mesh} />
        <points geometry={rig.cloud} material={rig.dots} frustumCulled={false} />
        <instancedMesh ref={joints} args={[undefined, undefined, 20]} material={shared.line} frustumCulled={false}>
          <sphereGeometry args={[0.045, 16, 12]} />
        </instancedMesh>
        <instancedMesh ref={links} args={[undefined, undefined, 20]} material={shared.line} frustumCulled={false}>
          <cylinderGeometry args={[0.011, 0.011, 1, 6]} />
        </instancedMesh>
      </group></group>
    </group>
  )
}
