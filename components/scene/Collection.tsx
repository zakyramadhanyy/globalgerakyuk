'use client'
import { Line, RoundedBox } from '@react-three/drei'
import { useFrame, useLoader, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  BufferAttribute, BufferGeometry, CatmullRomCurve3, Group, MathUtils, MeshBasicMaterial, SRGBColorSpace, TextureLoader, Vector3, VideoTexture, type Texture,
} from 'three'
import { devices, type DeviceId } from '@/lib/content'
import { poseArm, poseHand } from '@/lib/figure'
import { spots } from '@/lib/stations'
import { reducedMotion, useStore } from '@/lib/store'
import straps from '@/lib/straps.json'
import { clay, shared } from './materials'
import { Frame, isLive, Pedestal } from './parts'
import { usePerson } from './Person'

const RATIO = 1.6

/** A flat band following points on the body surface. */
function band(points: number[][], width: number, closed: boolean, centre: Vector3) {
  const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...(p as [number, number, number]))), closed)
  const n = 120
  const pos = new Float32Array((n + 1) * 6), idx: number[] = []
  const t = new Vector3(), out = new Vector3(), side = new Vector3()
  for (let i = 0; i <= n; i++) {
    const p = curve.getPoint(i / n)
    curve.getTangent(i / n, t)
    out.copy(p).sub(centre)
    side.crossVectors(t, out).normalize().multiplyScalar(width / 2)
    pos.set([p.x + side.x, p.y + side.y, p.z + side.z, p.x - side.x, p.y - side.y, p.z - side.z], i * 6)
    if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/** Shown until a video can play, and instead of it when motion is reduced. */
const stills = devices.map((d) => `/clips/${d.id}-still.jpg`)

function useFootage(media: Record<DeviceId, string>) {
  const posters = useLoader(TextureLoader, stills)
  const feed = useMemo(() => {
    const views = {} as Record<DeviceId, { el: HTMLVideoElement; tex: VideoTexture; still: Texture }>
    devices.forEach(({ id }, i) => {
      const el = Object.assign(document.createElement('video'), { src: media[id], loop: true, muted: true, playsInline: true, preload: 'auto' })
      const tex = new VideoTexture(el)
      tex.colorSpace = posters[i].colorSpace = SRGBColorSpace
      // Crop to the panel instead of stretching.
      el.addEventListener('loadedmetadata', () => {
        const k = el.videoWidth / el.videoHeight / RATIO
        tex.repeat.set(Math.min(1, 1 / k), Math.min(1, k))
        tex.offset.set((1 - tex.repeat.x) / 2, (1 - tex.repeat.y) / 2)
      })
      views[id] = { el, tex, still: posters[i] }
    })
    return { views, mat: new MeshBasicMaterial({ map: posters[0], toneMapped: false, color: '#f2f2f2' }) }
  }, [media, posters])
  useEffect(() => () => Object.values(feed.views).forEach((v) => v.el.pause()), [feed])
  return feed
}

export function Collection({ media }: { media: Record<DeviceId, string> }) {
  const strapGeo = useMemo(() => straps.map((s, i) => band(s, i ? 0.032 : 0.042, !i, new Vector3(i ? s[24][0] : 0, 1.12, 0))), [])
  const person = usePerson(clay)
  const feed = useFootage(media)
  const panel = useRef<Group>(null)
  const portrait = useThree((s) => s.size.width < s.size.height)
  const panelY = portrait ? 3.5 : 2.15
  const swap = useRef({ shown: 'chest' as DeviceId, turn: 0 })
  const spotsRef = useRef<Record<DeviceId, Group | null>>({ chest: null, second: null, third: null })

  useFrame(({ clock }, dt) => {
    const live = isLive(1)
    const still = reducedMotion()
    for (const { id } of devices) {
      const { el } = feed.views[id]
      const play = live && !still && id === swap.current.shown
      if (play && el.paused) void el.play().catch(() => {})
      else if (!play && !el.paused) el.pause()
    }
    for (const id of ['chest', 'second', 'third'] as DeviceId[]) {
      const g = spotsRef.current[id]
      const size = id === useStore.getState().device ? 1 : 0.72
      // Outlines of unconfirmed devices only exist while this section is open.
      if (g) g.scale.setScalar(MathUtils.damp(g.scale.x, live || id === 'chest' ? size : 0.001, 5, dt))
    }
    if (!live) return
    const { device } = useStore.getState()
    const s = swap.current
    if (device !== s.shown) s.turn = still ? 1 : Math.min(1, s.turn + dt * 4)
    else s.turn = still ? 0 : Math.max(0, s.turn - dt * 4)
    if (s.turn >= 1 && s.shown !== device) {
      s.shown = device
      feed.views[device].el.currentTime = 0
    }
    if (panel.current) {
      panel.current.scale.y = Math.max(0.02, 1 - s.turn)
      panel.current.position.y = panelY + (still ? 0 : Math.sin(clock.elapsedTime * 0.9) * 0.04)
    }
    const v = feed.views[s.shown]
    const map = !still && v.el.readyState > 1 ? v.tex : v.still
    if (feed.mat.map !== map) feed.mat.map = map
    const reach = still ? 0.5 : Math.sin(clock.elapsedTime * 0.9) * 0.5 + 0.5
    poseArm(person.rig, 0, [-0.4, -0.9, 0.25 + reach * 0.2], [0.35, -0.12 + reach * 0.1, 0.9], [0.9, -0.1, 0])
    poseArm(person.rig, 1, [0.4, -0.9, 0.2], [-0.3, -0.2 - reach * 0.05, 0.9], [-0.9, -0.1, 0])
    poseHand(person.hands[0], { curl: [0.3, 0.3, 0.35, 0.4, 0.45].map((c) => c + reach * 0.3), spread: 0.2 })
  })

  const ghost = (id: DeviceId) => (g: Group | null) => { spotsRef.current[id] = g }
  const cone = (z: number, w: number, h: number) => (
    <group>
      {[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => (
        <Line key={`${a}${b}`} points={[[0, 0, 0], [a * w, b * h, z]]} color="#2db84b" lineWidth={1.3} transparent opacity={0.8} fog toneMapped={false} />
      ))}
      <Line points={[[-w, -h, z], [w, -h, z], [w, h, z], [-w, h, z], [-w, -h, z]]} color="#2db84b" lineWidth={1.3} transparent opacity={0.8} fog toneMapped={false} />
    </group>
  )

  return (
    <group position={spots.collection}>
      <group rotation-y={0.1} position-x={-0.75}>
        <Pedestal r={1.1} h={0.4} />
        <group scale={2.45} position-y={-1.42}>
          <primitive object={person.mesh} />
          {strapGeo.map((g, i) => (
            <mesh key={i} geometry={g} material={shared.strap} castShadow receiveShadow />
          ))}
          <group position={[0, 1.13, 0.155]} ref={ghost('chest')}>
            <RoundedBox args={[0.088, 0.172, 0.014]} radius={0.007} smoothness={4} material={shared.ink} castShadow />
            <RoundedBox args={[0.036, 0.042, 0.008]} radius={0.004} position={[-0.019, 0.055, 0.009]} material={shared.metal} />
            {[0.064, 0.046].map((y) => (
              <mesh key={y} position={[-0.019, y, 0.014]} rotation-x={Math.PI / 2} material={shared.line}>
                <cylinderGeometry args={[0.0062, 0.0062, 0.004, 20]} />
              </mesh>
            ))}
            <group position={[-0.019, 0.055, 0.02]} rotation-x={0.38}>{cone(0.34, 0.13, 0.085)}</group>
          </group>
          {/* Unconfirmed devices stay as outlines until the team names them. */}
          <group position={[-0.44, 1.62, 0.3]} rotation={[0.3, 0.9, 0]} ref={ghost('second')}>
            <mesh material={shared.ghost}><boxGeometry args={[0.11, 0.08, 0.05, 3, 2, 1]} /></mesh>
            {cone(0.16, 0.07, 0.045)}
          </group>
          <group position={[0.16, 2.0, 0.24]} rotation={[1.1, 0, 0]} ref={ghost('third')}>
            <mesh material={shared.ghost} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.045, 0.045, 0.06, 12, 2]} /></mesh>
            {cone(0.16, 0.07, 0.045)}
          </group>
        </group>
      </group>
      <group position-x={portrait ? 0.8 : 1.5} position-z={portrait ? -0.3 : 0.2} scale={portrait ? 0.6 : 1} rotation-y={0.05}><group ref={panel} position-y={panelY}>
        <Frame w={1.92} h={1.2}>
          <mesh material={feed.mat}><planeGeometry args={[1.92, 1.2]} /></mesh>
        </Frame>
      </group></group>
    </group>
  )
}
