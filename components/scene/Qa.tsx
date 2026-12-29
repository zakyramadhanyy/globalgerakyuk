'use client'
import { RoundedBox } from '@react-three/drei'
import { useFrame, useLoader, useThree } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { CanvasTexture, ImageLoader, MeshPhysicalMaterial, SRGBColorSpace } from 'three'
import { clips, copy } from '@/lib/content'
import { drawScreen, SH, SW } from '@/lib/screen'
import { spots } from '@/lib/stations'
import { reducedMotion, useStore } from '@/lib/store'
import { shared, themed } from './materials'
import { isLive } from './parts'

const W = 4.3, H = (W * SH) / SW, Y = 0.72 + H / 2
const alloy = themed(new MeshPhysicalMaterial({ roughness: 0.34, metalness: 0.55 }), '#dfe6e1', '#6f8176')
const files = clips.map((c) => `/clips/${c.kind}.jpg`)

export function Qa() {
  const portrait = useThree((s) => s.size.width < s.size.height)
  const imgs = useLoader(ImageLoader, files)
  const screen = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = SW
    canvas.height = SH
    const map = new CanvasTexture(canvas)
    map.colorSpace = SRGBColorSpace
    map.anisotropy = 8
    // Black glass that emits the picture, so the room still reflects in it.
    const mat = new MeshPhysicalMaterial({ color: '#000', roughness: 0.16, emissive: '#fff', emissiveMap: map, emissiveIntensity: 0.92, envMapIntensity: 0.55 })
    return { ctx: canvas.getContext('2d')!, map, mat }
  }, [])
  const run = useRef({ at: 0, from: null as number | null, since: 0, drawn: '' })

  useFrame(({ clock }) => {
    const r = run.current
    if (!isLive(3) && r.drawn) return
    const { clip, verdicts, lang } = useStore.getState()
    const now = clock.elapsedTime
    if (clip !== r.at) Object.assign(r, { from: r.at, at: clip, since: now })
    const still = reducedMotion()
    const t = still || r.from === null ? 1 : Math.min(1, (now - r.since) / 0.75)
    const alpha = still || r.from === null ? 1 : Math.min(1, Math.max(0, (now - r.since - 0.75) / 0.35))
    // Redraw only while something changes, or once the web font arrives.
    const key = `${lang}:${clip}:${t}:${alpha}:${document.fonts.status}`
    if (key === r.drawn) return
    r.drawn = key
    drawScreen(screen.ctx, getComputedStyle(document.body).fontFamily, imgs, clip, verdicts, r.from, t, alpha, copy[lang])
    screen.map.needsUpdate = true
  })

  return (
    <group position={spots.qa} rotation-y={0.3} scale={portrait ? 0.62 : 0.88}>
      {/* Desk */}
      <RoundedBox args={[5.2, 0.24, 2.5]} radius={0.06} smoothness={5} position={[0, 0.12, 0]} material={shared.stage} castShadow receiveShadow />
      <mesh position={[0, 0.243, 1.1]} material={shared.line}><boxGeometry args={[4.8, 0.01, 0.022]} /></mesh>
      {/* Stand */}
      <RoundedBox args={[1.5, 0.05, 0.95]} radius={0.024} smoothness={5} position={[0, 0.265, -0.15]} material={alloy} castShadow receiveShadow />
      <RoundedBox args={[0.42, 1.5, 0.07]} radius={0.03} smoothness={5} position={[0, 0.98, -0.36]} rotation-x={0.08} material={alloy} castShadow receiveShadow />
      {/* Display, tipped back a little like a real one */}
      <group position={[0, Y, 0]} rotation-x={-0.045}>
        <RoundedBox args={[W + 0.1, H + 0.1, 0.07]} radius={0.034} smoothness={6} position-z={-0.037} material={shared.ink} castShadow />
        <RoundedBox args={[W * 0.62, H * 0.6, 0.16]} radius={0.07} smoothness={5} position-z={-0.13} material={alloy} castShadow />
        <mesh material={screen.mat} position-z={0.0005}><planeGeometry args={[W, H]} /></mesh>
      </group>
    </group>
  )
}
