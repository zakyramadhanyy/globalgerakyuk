'use client'
import { Line, RoundedBox } from '@react-three/drei'
import { useFrame, useLoader, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import {
  Group, MathUtils, MeshBasicMaterial, Quaternion, SRGBColorSpace, TextureLoader, Vector3, VideoTexture, type Texture,
} from 'three'
import { devices, type DeviceId } from '@/lib/content'
import { strap, trunk, type Loop } from '@/lib/harness'
import { spots } from '@/lib/stations'
import { reducedMotion, useStore } from '@/lib/store'
import { useHuman } from './Human'
import { shared, webbing } from './materials'
import { Frame, isLive, Pedestal } from './parts'

const RATIO = 1.6

const BAND = 1.2
const loops: Loop[] = [
  { centre: [0, BAND, 0], u: [0, 0, 1], v: [1, 0, 0], from: 0, to: Math.PI * 2, closed: true, width: 0.05 },
  // Over each shoulder, a little further apart at the top than at the phone.
  ...[-1, 1].map((x) => ({ centre: [x * 0.082, BAND, 0], u: [0, 0, 1], v: [x * 0.13, 1, 0], from: 0, to: Math.PI, width: 0.044 })),
]

/** Slider that shortens a strap: a frame with a bar across the webbing. */
function Slider({ width, ...place }: { width: number; position: Vector3; quaternion: Quaternion }) {
  const w = width + 0.012
  return (
    <group {...place}>
      {[-0.015, 0, 0.015].map((y) => <RoundedBox key={y} args={[w, 0.0055, 0.006]} radius={0.0024} smoothness={3} position={[0, y, 0.002]} material={shared.metal} castShadow />)}
      {[-1, 1].map((x) => <RoundedBox key={x} args={[0.0055, 0.0355, 0.006]} radius={0.0024} smoothness={3} position={[(x * w) / 2, 0, 0.002]} material={shared.metal} castShadow />)}
    </group>
  )
}

/** Side-release buckle of the chest band. */
function Clip(place: { position: Vector3; quaternion: Quaternion }) {
  return (
    <group {...place}>
      <RoundedBox args={[0.056, 0.034, 0.012]} radius={0.005} smoothness={4} position={[0, -0.012, 0.004]} material={shared.ink} castShadow />
      <RoundedBox args={[0.05, 0.024, 0.01]} radius={0.004} smoothness={4} position={[0, 0.019, 0.004]} material={shared.ink} castShadow />
      <RoundedBox args={[0.022, 0.014, 0.003]} radius={0.0014} position={[0, -0.012, 0.0105]} material={shared.green} />
    </group>
  )
}

/** Plate, clamp and phone. The rear cameras look forward and slightly down, at the hands. */
function Phone({ children }: { children: ReactNode }) {
  return (
    <group>
      <RoundedBox args={[0.118, 0.092, 0.012]} radius={0.0055} smoothness={4} position-z={0.004} material={shared.deep} castShadow receiveShadow />
      <group position-z={0.02} rotation-x={0.06}>
        <RoundedBox args={[0.05, 0.05, 0.022]} radius={0.006} position-z={-0.006} material={shared.ink} />
        <RoundedBox args={[0.079, 0.162, 0.009]} radius={0.0044} smoothness={5} position-z={0.0085} material={shared.metal} castShadow />
        <RoundedBox args={[0.0765, 0.1595, 0.0096]} radius={0.0044} smoothness={5} position-z={0.0087} material={shared.ink} castShadow />
        {/* Clamp jaws hold the long sides. */}
        {[-1, 1].map((x) => (
          <group key={x} position={[x * 0.0415, -0.012, 0.007]}>
            <RoundedBox args={[0.007, 0.05, 0.021]} radius={0.003} smoothness={3} material={shared.green} castShadow />
            <RoundedBox args={[0.012, 0.05, 0.004]} radius={0.0018} position={[-x * 0.0035, 0, 0.0095]} material={shared.green} />
          </group>
        ))}
        <group position={[-0.0165, 0.053, 0.0145]}>
          <RoundedBox args={[0.036, 0.044, 0.005]} radius={0.0024} smoothness={4} material={shared.deep} castShadow />
          {[[-0.0078, 0.0105], [-0.0078, -0.0105], [0.0092, 0]].map(([x, y]) => (
            <group key={`${x}${y}`} position={[x, y, 0.003]} rotation-x={Math.PI / 2}>
              <mesh material={shared.metal}><cylinderGeometry args={[0.0083, 0.0083, 0.003, 28]} /></mesh>
              <mesh material={shared.ink} position-y={0.0009}><cylinderGeometry args={[0.0066, 0.0066, 0.003, 28]} /></mesh>
              <mesh material={shared.line} position-y={0.0018}><cylinderGeometry args={[0.0022, 0.0022, 0.002, 16]} /></mesh>
            </group>
          ))}
        </group>
        <group position={[-0.0165, 0.053, 0.02]} rotation-x={0.38}>{children}</group>
      </group>
    </group>
  )
}

/** Shown until a video can play, and instead of it when motion is reduced. */
const stills = devices.map((d) => `/clips/${d}-still.jpg`)

function useFootage(media: Record<DeviceId, string>) {
  const posters = useLoader(TextureLoader, stills)
  const feed = useMemo(() => {
    const views = {} as Record<DeviceId, { el: HTMLVideoElement; tex: VideoTexture; still: Texture }>
    devices.forEach((id, i) => {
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

/** Working at a table: both hands in front, low enough to leave the straps and phone in view. */
function pose(rig: ReturnType<typeof useHuman>['rig'], reach: number) {
  rig.arm(0, [-0.42, -0.95, 0.12 + reach * 0.16], [0.24, -0.3 + reach * 0.1, 0.9], [0.9, -0.25, 0])
  rig.arm(1, [0.42, -0.95, 0.12], [-0.2, -0.34 - reach * 0.05, 0.9], [-0.9, -0.25, 0])
  rig.hand(0, { curl: [0.3, 0.3, 0.35, 0.4, 0.45].map((c) => c + reach * 0.25), spread: 0.2 })
  rig.hand(1, { curl: [0.3, 0.32, 0.38, 0.43, 0.48], spread: 0.15 })
  rig.look(0.2, -0.1 + reach * 0.08)
}

export function Collection({ media }: { media: Record<DeviceId, string> }) {
  const person = useHuman({ shirt: 'body-plain' })
  const straps = useMemo(() => {
    pose(person.rig, 0.5)
    const body = trunk(person.mesh)
    return loops.map((l) => strap(body, l))
  }, [person])
  const feed = useFootage(media)
  const panel = useRef<Group>(null)
  const portrait = useThree((s) => s.size.width < s.size.height)
  const panelY = portrait ? 3.5 : 2.15
  const swap = useRef({ shown: 'chest' as DeviceId, turn: 0 })
  const spotsRef = useRef<Record<DeviceId, Group | null>>({ chest: null, second: null, third: null })

  useFrame(({ clock }, dt) => {
    const live = isLive(1)
    const still = reducedMotion()
    for (const id of devices) {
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
    pose(person.rig, reach)
    if (!still) person.rig.blink(clock.elapsedTime)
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
        <group scale={2.7} position-y={-1.6}>
          <primitive object={person.mesh} />
          <group position-y={person.mesh.position.y}>
            {straps.map((s, i) => <mesh key={i} geometry={s.geometry} material={webbing} castShadow receiveShadow />)}
            {[1, 2].map((i) => <Slider key={i} width={loops[i].width} {...straps[i].at(0.2)} />)}
            <Clip {...straps[0].at(0.13)} />
            <group position={[0, BAND, straps[0].at(0).position.z]}><Phone><group ref={ghost('chest')}>{cone(0.34, 0.13, 0.085)}</group></Phone></group>
          </group>
          {/* Unconfirmed devices stay as outlines until the team names them. */}
          <group position={[-0.44, 1.62, 0.3]} rotation={[0.3, 0.9, 0]} ref={ghost('second')}>
            <mesh material={shared.ghost}><boxGeometry args={[0.11, 0.08, 0.05, 3, 2, 1]} /></mesh>
            {cone(0.16, 0.07, 0.045)}
          </group>
          <group position={[0.16, 1.93, 0.24]} rotation={[1.1, 0, 0]} ref={ghost('third')}>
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
