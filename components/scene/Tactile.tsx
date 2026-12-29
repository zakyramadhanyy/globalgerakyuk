'use client'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { Group, InstancedMesh, LatheGeometry, MathUtils, Object3D, Vector2, Vector3 } from 'three'
import { skinned } from '@/lib/figure'
import { holdCup, pads, realHandBones, type Cup } from '@/lib/hand'
import { spots } from '@/lib/stations'
import { reducedMotion, useStore } from '@/lib/store'
import { pressureMaterial, shared, touchedGlass } from './materials'
import { isLive, Pedestal } from './parts'
import { useRealHand } from './RealHand'

const RINGS = 5
const o = new Object3D()
/** The cup in the hand's space: it stands along x. */
const cupAt = new Vector3(0.02, 1, 0.62)
const hold: Cup = { centre: cupAt, radius: (x) => 0.4 + (Math.min(0.72, Math.max(-0.7, x - cupAt.x)) + 0.7) * 0.0507 }

export function Tactile() {
  const { geometry, skin } = useRealHand()
  const cup = useRef<Group>(null)
  const waves = useRef<InstancedMesh>(null)
  const g = useRef(0)
  const rig = useMemo(() => {
    const bones = realHandBones()
    const surface = pressureMaterial(skin, pads)
    const mesh = skinned(geometry, surface.mat, bones)
    const { set, touch } = holdCup(bones, hold)
    // From the hand's space to the cup's, which is turned a quarter back.
    const glass = touchedGlass(touch.map((p) => p.clone().sub(cupAt)).map((p) => new Vector3(-p.y, p.x, p.z)), surface.grip)
    return { surface, mesh, set, glass }
  }, [geometry, skin])
  const cupGeo = useMemo(() => {
    const pts = [[0, -0.72], [0.36, -0.72], [0.4, -0.68], [0.47, 0.7], [0.485, 0.74], [0.46, 0.74], [0.445, 0.7], [0.375, -0.6], [0, -0.6]]
    return new LatheGeometry(pts.map(([x, y]) => new Vector2(x, y)), 72)
  }, [])

  // A sleeve covers where the arm ends.
  const sleeve = useMemo(() => new LatheGeometry([[0, -2.5], [0.4, -2.48], [0.42, -2.3], [0.385, -1.6], [0.385, -1.42], [0.37, -1.4], [0.345, -1.42], [0.34, -1.7]].map(([x, y]) => new Vector2(x, y)), 64), [])

  useEffect(() => {
    const up = () => useStore.setState({ gripping: false })
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    window.addEventListener('blur', up)
    return () => {
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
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
    // Loose and breathing until the visitor presses, then closed on the glass.
    rig.set(k + (1 - k) * Math.sin(t * 1.1) * 0.08)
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
        onPointerDown={(e) => {
          if (!isLive(2)) return
          e.stopPropagation()
          // The hold button lets go when it loses focus, so take the focus before gripping.
          if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
          useStore.setState({ gripping: true })
        }}
        onPointerOver={() => { if (isLive(2)) document.body.style.cursor = 'grab' }}
        onPointerOut={() => { document.body.style.cursor = '' }}
      >
        {/* Hand lies on its side: thumb up, palm to the viewer, wrapped around the cup. */}
        <group rotation-z={Math.PI / 2} scale={1.12}>
          <primitive object={rig.mesh} />
          <mesh geometry={sleeve} material={shared.cloth} position={[0.055, -0.2, 0.025]} scale={[1.17, 1, 1.17]} castShadow receiveShadow />
          <group position={cupAt} rotation-z={-Math.PI / 2}>
            <group ref={cup}>
              <mesh geometry={cupGeo} material={rig.glass} renderOrder={3} />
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
