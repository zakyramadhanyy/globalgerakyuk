'use client'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { Group, InstancedMesh, LatheGeometry, MathUtils, Object3D, Vector2 } from 'three'
import { handBones, poseHand, skinned } from '@/lib/figure'
import { spots } from '@/lib/stations'
import { reducedMotion, useStore } from '@/lib/store'
import { pressureMaterial, shared } from './materials'
import { isLive, Pedestal, useModel } from './parts'

const RINGS = 5
const o = new Object3D()

export function Tactile() {
  const geometry = useModel('hand')
  const cup = useRef<Group>(null)
  const waves = useRef<InstancedMesh>(null)
  const g = useRef(0)
  const rig = useMemo(() => {
    const bones = handBones()
    const surface = pressureMaterial()
    return { bones, surface, mesh: skinned(geometry, surface.mat, bones) }
  }, [geometry])
  const cupGeo = useMemo(() => {
    const pts = [[0, -0.72], [0.36, -0.72], [0.4, -0.68], [0.47, 0.7], [0.485, 0.74], [0.46, 0.74], [0.445, 0.7], [0.375, -0.6], [0, -0.6]]
    return new LatheGeometry(pts.map(([x, y]) => new Vector2(x, y)), 72)
  }, [])

  useEffect(() => {
    const up = () => useStore.setState({ gripping: false })
    window.addEventListener('pointerup', up)
    window.addEventListener('blur', up)
    return () => {
      window.removeEventListener('pointerup', up)
      window.removeEventListener('blur', up)
      document.body.style.cursor = ''
    }
  }, [])

  useFrame(({ clock }, dt) => {
    if (!isLive(2)) return
    const t = reducedMotion() ? 0 : clock.elapsedTime
    g.current = MathUtils.damp(g.current, useStore.getState().gripping ? 1 : 0, 5, dt)
    const k = g.current
    rig.surface.grip.value = k
    rig.surface.time.value = t
    const idle = Math.sin(t * 1.1) * 0.012
    poseHand(rig.bones, { curl: [0.5, 0.56, 0.58, 0.59, 0.62].map((c) => c - 0.05 * (1 - k) + idle), spread: 0.12 })
    cup.current?.scale.set(1 - k * 0.035, 1 + k * 0.012, 1 - k * 0.05)
    for (let i = 0; i < RINGS; i++) {
      const w = (t * 0.45 + i / RINGS) % 1
      o.position.y = -0.55 + (i / (RINGS - 1)) * 1.1
      o.scale.setScalar((1.03 + w * 0.5) * Math.max(k - w * 0.5, 0.0001) * (k > 0.05 ? 1 : 0))
      o.updateMatrix()
      waves.current?.setMatrixAt(i, o.matrix)
    }
    if (waves.current) waves.current.instanceMatrix.needsUpdate = true
  })

  return (
    <group position={spots.tactile}>
      <Pedestal r={1.35} h={0.4} />
      <group
        position={[0.95, 1.31, -0.35]}
        rotation={[0, -0.12, 0]}
        onPointerDown={(e) => { if (isLive(2)) { e.stopPropagation(); useStore.setState({ gripping: true }) } }}
        onPointerOver={() => { if (isLive(2)) document.body.style.cursor = 'grab' }}
        onPointerOut={() => { document.body.style.cursor = '' }}
      >
        {/* Hand lies on its side: thumb up, palm to the viewer, wrapped around the cup. */}
        <group rotation-z={Math.PI / 2} scale={1.12}>
          <primitive object={rig.mesh} />
          <group position={[0.02, 0.98, 0.6]} rotation-z={-Math.PI / 2}>
            <group ref={cup}>
              <mesh geometry={cupGeo} material={shared.glass} renderOrder={3} />
              {[0.735, -0.7].map((y) => (
                <mesh key={y} position-y={y} rotation-x={Math.PI / 2} material={shared.metal}>
                  <torusGeometry args={[y > 0 ? 0.472 : 0.385, 0.013, 10, 72]} />
                </mesh>
              ))}
            </group>
            <instancedMesh ref={waves} args={[undefined, undefined, RINGS]} material={shared.line} frustumCulled={false}>
              <torusGeometry args={[0.47, 0.004, 6, 72]} onUpdate={(g) => { if (!g.userData.flat) { g.rotateX(Math.PI / 2); g.userData.flat = true } }} />
            </instancedMesh>
          </group>
        </group>
      </group>
    </group>
  )
}
