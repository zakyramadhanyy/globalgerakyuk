'use client'
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { InstancedMesh, Object3D, Vector3 } from 'three'
import { headAt, LINE_Y, STEPS, theRoute } from '@/lib/route'
import { COUNT, hush, scroll } from '@/lib/scroll'
import { reducedMotion } from '@/lib/store'
import { lineMaterial, ribbon } from './line'
import { shared } from './materials'

const ARROWS = 20
const o = new Object3D(), t = new Vector3(), s = new Vector3(), up = new Vector3(0, 1, 0)

/** The logo's green line and red arrows. The line fills in as the visitor scrolls and closes on itself at the loop. */
export function Ground() {
  const arrows = useRef<InstancedMesh>(null)
  const { curve } = theRoute()
  const geo = useMemo(() => ribbon((u, p, d) => { curve.getPointAt(u, p); curve.getTangentAt(u, d) }, STEPS, LINE_Y), [curve])
  const { m: mat, lit } = useMemo(() => lineMaterial({ value: [0, 0] }), [])
  const flow = useRef(0)

  useFrame(({ camera, size }, dt) => {
    const head = headAt(scroll.pos)
    // On the way back to the start the tail catches up, so the loop closes without a jump.
    const u0 = Math.max(0, scroll.pos - (COUNT - 1)), tail = u0 * u0 * (3 - 2 * u0)
    lit.value[0] = tail
    lit.value[1] = head
    const mesh = arrows.current
    if (!mesh) return
    if (!reducedMotion()) flow.current = (flow.current + Math.min(dt, 0.05) * (0.0075 + scroll.velocity * 0.02) + 1) % 1
    for (let n = 0; n < ARROWS; n++) {
      const u = (flow.current + n / ARROWS) % 1
      const inside = (x: number) => Math.min(1, Math.max(0, (x - tail) * 60), Math.max(0, (head - x) * 60))
      curve.getPointAt(u, o.position)
      curve.getTangentAt(u, t)
      o.quaternion.setFromUnitVectors(up, t)
      o.position.y = 0.09
      s.copy(o.position).project(camera)
      const clear = hush((s.x + 1) / 2 * size.width, (1 - s.y) / 2 * size.height)
      o.scale.setScalar(Math.max(0.0001, Math.max(inside(u), inside(u + 1)) * clear))
      o.updateMatrix()
      mesh.setMatrixAt(n, o.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  })

  return (
    <group>
      <mesh geometry={geo} material={mat} renderOrder={2} frustumCulled={false} />
      <instancedMesh ref={arrows} args={[undefined, undefined, ARROWS]} material={shared.arrow} frustumCulled={false}>
        <coneGeometry args={[0.095, 0.24, 24]} />
      </instancedMesh>
    </group>
  )
}
