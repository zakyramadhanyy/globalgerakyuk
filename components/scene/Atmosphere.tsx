'use client'
import { Environment, Lightformer } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { Bloom, EffectComposer, N8AO, Noise, SMAA, Vignette } from '@react-three/postprocessing'
import type { BloomEffect } from 'postprocessing'
import { useMemo, useRef } from 'react'
import { Color, DirectionalLight, Fog, HemisphereLight, MathUtils, ShaderMaterial, ShadowMaterial, Vector3 } from 'three'
import { reducedMotion, useStore } from '@/lib/store'
import { focus } from './focus'
import { paint, palette, theme } from './materials'

const c = (k: keyof typeof palette) => [new Color(palette[k][0]), new Color(palette[k][1])] as const
const bg = c('bg'), pool = c('pool'), dots = c('dots'), shadow = c('shadow')
const SUN = new Vector3(-5.5, 9, 5.5)

/**
 * Floor, backdrop, light and shadow as one unit.
 * The floor fades into exactly the backdrop colour, so there is no horizon line.
 */
export function Atmosphere() {
  const { scene, gl } = useThree()
  const key = useRef<DirectionalLight>(null)
  const rim = useRef<DirectionalLight>(null)
  const sky = useRef<HemisphereLight>(null)
  const shade = useRef<ShadowMaterial>(null)
  const bloom = useRef<BloomEffect>(null)
  const painted = useRef(-1)
  const back = useMemo(() => new Color(palette.bg[0]), [])
  const fog = useMemo(() => new Fog(palette.bg[0], 12, 26), [])
  const floor = useMemo(() => new ShaderMaterial({
    uniforms: { bg: { value: new Color() }, pool: { value: new Color() }, dots: { value: new Color() }, at: { value: new Vector3() }, size: { value: 9 } },
    vertexShader: 'varying vec3 w; void main() { vec4 p = modelMatrix * vec4(position, 1.0); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `uniform vec3 bg; uniform vec3 pool; uniform vec3 dots; uniform vec3 at; uniform float size; varying vec3 w;
      void main() {
        float d = length(w.xz - at.xz) / size;
        vec3 col = mix(bg, pool, exp(-d * d * 2.2));
        vec2 g = abs(fract(w.xz / 0.55) - 0.5) * 0.55;
        float px = fwidth(w.x) + fwidth(w.z);
        float m = 1.0 - smoothstep(0.014, 0.014 + px, length(0.275 - g));
        col = mix(col, dots, m * 0.7 * (1.0 - smoothstep(0.25, 0.95, d)));
        gl_FragColor = vec4(col, 1.0);
      }`,
  }), [])

  useFrame(({ camera }, dt) => {
    const target = useStore.getState().theme === 'dark' ? 1 : 0
    let k = MathUtils.damp(theme.value, target, 5, dt)
    if (reducedMotion() || painted.current < 0 || Math.abs(k - target) < 0.002) k = target
    if (k !== painted.current) {
      painted.current = k
      paint(k)
      scene.background = back.lerpColors(...bg, k)
      fog.color.copy(back)
      scene.fog = fog
      floor.uniforms.bg.value.copy(back)
      floor.uniforms.pool.value.lerpColors(...pool, k)
      floor.uniforms.dots.value.lerpColors(...dots, k)
      key.current!.intensity = MathUtils.lerp(1.5, 1.9, k)
      rim.current!.intensity = MathUtils.lerp(0.3, 2, k)
      sky.current!.intensity = MathUtils.lerp(0.55, 0.22, k)
      shade.current!.color.lerpColors(...shadow, k)
      shade.current!.opacity = MathUtils.lerp(0.26, 0.6, k)
    }
    // Every frame: drei's Environment resets this when it mounts.
    scene.environmentIntensity = MathUtils.lerp(0.86, 0.42, k)
    if (bloom.current) bloom.current.intensity = k * 0.75
    // Light, shadow map, floor pool and fog travel with the camera's subject.
    const dist = camera.position.distanceTo(focus)
    fog.near = dist + 1.5
    fog.far = dist + 15
    floor.uniforms.at.value.copy(focus)
    floor.uniforms.size.value = dist * 0.85
    key.current!.position.copy(focus).add(SUN)
    key.current!.target.position.set(focus.x, 1, focus.z)
    key.current!.target.updateMatrixWorld()
    rim.current!.position.set(focus.x + 5, 5, focus.z - 7)
    rim.current!.target.position.copy(focus)
    rim.current!.target.updateMatrixWorld()
    gl.shadowMap.needsUpdate = true
  })

  return (
    <>
      <hemisphereLight ref={sky} args={['#ffffff', '#b9c9bd', 0.55]} />
      <directionalLight
        ref={key} castShadow color="#fffdf6" shadow-mapSize={[1024, 1024]} shadow-radius={9} shadow-blurSamples={18}
        shadow-bias={-0.0004} shadow-normalBias={0.03} shadow-camera-left={-7} shadow-camera-right={7}
        shadow-camera-top={7} shadow-camera-bottom={-7} shadow-camera-near={1} shadow-camera-far={26}
      />
      <directionalLight ref={rim} color="#8dffae" />
      <Environment frames={1} resolution={256}>
        <color attach="background" args={['#a9b3ab']} />
        <Lightformer form="rect" intensity={3.4} position={[-4, 6, 4]} scale={[7, 5, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={1.8} position={[6, 3, 3]} scale={[1.6, 7, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={2.2} color="#dfffe7" position={[3, 2, -7]} scale={[8, 1.4, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={0.25} color="#5c6b60" position={[0, -5, 0]} scale={[12, 12, 1]} target={[0, 0, 0]} />
      </Environment>
      <mesh material={floor} rotation-x={-Math.PI / 2}><planeGeometry args={[220, 220]} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.003} receiveShadow renderOrder={1}>
        <planeGeometry args={[220, 220]} />
        <shadowMaterial ref={shade} depthWrite={false} fog={false} />
      </mesh>
      <EffectComposer multisampling={0}>
        <N8AO halfRes aoRadius={0.9} distanceFalloff={0.6} intensity={2.2} color="#0b2414" quality="medium" />
        <Bloom ref={bloom} mipmapBlur intensity={0} luminanceThreshold={1} luminanceSmoothing={0.2} />
        <Vignette offset={0.5} darkness={0.22} />
        <Noise premultiply opacity={0.16} />
        <SMAA />
      </EffectComposer>
    </>
  )
}
