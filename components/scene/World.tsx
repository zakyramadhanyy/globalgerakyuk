'use client'
import { Canvas, useFrame } from '@react-three/fiber'
import { Suspense, useRef } from 'react'
import { VSMShadowMap } from 'three'
import type { DeviceId } from '@/lib/content'
import { MAX_DPR } from '@/lib/scroll'
import { useStore } from '@/lib/store'
import { Atmosphere } from './Atmosphere'
import { CameraRig } from './CameraRig'
import { Collection } from './Collection'
import { Ground } from './Ground'
import { Hero } from './Hero'
import { Humanoid } from './Humanoid'
import { Privacy } from './Privacy'
import { Qa } from './Qa'
import { Tactile } from './Tactile'

/** Reports ready once shaders are compiled and a few frames have been drawn. */
function Warmup() {
  const n = useRef(0)
  useFrame(() => {
    if (n.current < 8 && ++n.current === 8) useStore.setState({ ready: true })
  })
  return null
}

export default function World({ media }: { media: Record<DeviceId, string> }) {
  const paused = useStore((s) => s.ready && !s.entered)
  return (
    <Canvas
      dpr={[1, MAX_DPR]}
      resize={{ scroll: false }}
      camera={{ fov: 24, near: 0.5, far: 90, position: [-20, 5, 19] }}
      gl={{ antialias: false, stencil: false, powerPreference: 'high-performance' }}
      shadows={{ type: VSMShadowMap }}
      frameloop={paused ? 'never' : 'always'}
      onCreated={({ gl }) => { gl.localClippingEnabled = true }}
    >
      <CameraRig />
      <Suspense fallback={null}>
        <Ground />
        <Hero />
        <Collection media={media} />
        <Tactile />
        <Qa />
        <Humanoid />
        <Privacy />
        <Warmup />
      </Suspense>
      <Atmosphere />
    </Canvas>
  )
}
