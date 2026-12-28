'use client'
import { useFrame, useThree } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { Color, InstancedMesh, Object3D } from 'three'
import { spots } from '@/lib/stations'
import { reducedMotion } from '@/lib/store'
import { clay } from './materials'
import { isLive, Pedestal } from './parts'
import { usePerson } from './Person'

const o = new Object3D(), c = new Color()
const CELL = 0.05

/** Solid mosaic that replaces a bystander's face. */
function Mask({ seed }: { seed: number }) {
  const ref = useRef<InstancedMesh>(null)
  const cells = useMemo(() => {
    const out: number[][] = []
    for (let x = -3; x <= 3; x++) for (let y = -3; y <= 4; y++) for (let z = -3; z <= 3; z++) {
      const r = (x / 2.75) ** 2 + ((y - 0.3) / 3.6) ** 2 + (z / 2.95) ** 2
      if (r < 1.02 && r > 0.35) out.push([x, y, z])
    }
    return out
  }, [])
  const last = useRef(-1)
  useFrame(({ clock }) => {
    const m = ref.current
    if (!m || (!isLive(6) && last.current >= 0)) return
    const step = reducedMotion() ? 0 : Math.floor(clock.elapsedTime * 2.5)
    if (step === last.current) return
    last.current = step
    cells.forEach(([x, y, z], i) => {
      const n = Math.abs(Math.sin(i * 12.9898 + seed * 7 + step * 0.9) * 43758.5453) % 1
      o.position.set(x * CELL, 1.69 + y * CELL, z * CELL)
      o.scale.setScalar(0.96)
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
      m.setColorAt(i, c.set(['#8fae9a', '#b9ccbf', '#d9e4dc', '#4f8564', '#0f5c2e'][Math.floor(n * 5)]))
    })
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  })
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, cells.length]} castShadow frustumCulled={false}>
      <boxGeometry args={[CELL, CELL, CELL]} />
      <meshStandardMaterial roughness={0.6} />
    </instancedMesh>
  )
}

export function Privacy() {
  const a = usePerson(clay)
  const b = usePerson(clay)
  const centre = usePerson(clay)
  const portrait = useThree((s) => s.size.width < s.size.height)
  return (
    <group position={spots.privacy} rotation-y={0.12}>
      <Pedestal r={1.05} h={0.4} />
      <group scale={2.3} position-y={-1.3}>
        <primitive object={centre.mesh} />
      </group>
      {([[-1.75, -1.5, 0.3, a, 1], [1.8, -1.7, -0.3, b, 2]] as const).map(([x, z, turn, p, seed]) => (
        <group key={seed} position={portrait ? [x * 0.62, 0, z * 1.7] : [x, 0, z]} rotation-y={turn}>
          <Pedestal r={0.85} h={0.24} />
          <group scale={2.05} position-y={-1.28}>
            <primitive object={p.mesh} />
            <Mask seed={seed} />
          </group>
        </group>
      ))}
    </group>
  )
}
