'use client'
import { useLoader } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import { useMemo, type ReactNode } from 'react'
import { FileLoader, LatheGeometry, Vector2, type BufferGeometry } from 'three'
import { parseModel } from '@/lib/figure'
import { COUNT, scroll } from '@/lib/scroll'
import { useStore } from '@/lib/store'
import { ring } from './line'
import { shared } from './materials'

const cache = new WeakMap<object, BufferGeometry>()
export function useModel(name: 'hand' | 'body') {
  const buf = useLoader(FileLoader, `/models/${name}.bin`, (l) => l.setResponseType('arraybuffer')) as ArrayBuffer
  return useMemo(() => {
    let g = cache.get(buf)
    if (!g) cache.set(buf, (g = parseModel(buf)))
    return g
  }, [buf])
}

/** True while a section is on screen or coming into view, so idle stations cost nothing. */
export const isLive = (...sections: number[]) => {
  const { jump, pos } = scroll
  if (sections.includes(useStore.getState().section)) return true
  if (jump) return sections.includes(jump.to)
  return sections.includes(Math.floor(pos + 0.03) % COUNT) || sections.includes(Math.ceil(pos - 0.03) % COUNT)
}

/** Low stage in the floor's own colour with a thin green line, so subjects sit in the scene. */
export function Pedestal({ r = 1.2, h = 0.34 }: { r?: number; h?: number }) {
  const profile = useMemo(() => {
    const b = 0.05
    const pts = [new Vector2(0, h)]
    for (let i = 0; i <= 8; i++) {
      const a = (i / 8) * (Math.PI / 2)
      pts.push(new Vector2(r - b + Math.sin(a) * b, h - b + Math.cos(a) * b))
    }
    pts.push(new Vector2(r, 0))
    return new LatheGeometry(pts.reverse(), 96)
  }, [r, h])
  return (
    <group>
      <mesh geometry={profile} material={shared.stage} castShadow receiveShadow />
      <mesh {...ring(r * 1.16)} renderOrder={2} />
    </group>
  )
}

export function Frame({ w, h, children }: { w: number; h: number; children?: ReactNode }) {
  return (
    <group>
      <RoundedBox args={[w + 0.06, h + 0.06, 0.06]} radius={0.028} smoothness={5} material={shared.ink} position-z={-0.034} castShadow receiveShadow />
      {children}
    </group>
  )
}
