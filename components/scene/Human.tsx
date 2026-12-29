'use client'
import { useLoader } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import { useMemo } from 'react'
import { DoubleSide, FileLoader, MeshPhysicalMaterial, SRGBColorSpace, Vector2, type Plane, type Texture } from 'three'
import { skinned } from '@/lib/figure'
import { humanRig, parseHuman } from '@/lib/human'
import main from '@/lib/human.json'
import man from '@/lib/human-man.json'
import woman from '@/lib/human-woman.json'
import { themed } from './materials'

/** `man` has short hair painted on the head, so there are no strands to load. */
const people = {
  main: { dir: '/human', joints: main, hair: 'hair' },
  woman: { dir: '/human/woman', joints: woman, hair: 'hair' },
  man: { dir: '/human/man', joints: man, hair: 'head' },
}
const files = (dir: string, body: string, hair: string) => {
  const file = (n: string) => `${dir}/${n}.webp`
  return {
    body: file(body), head: file('head'), hair: file(hair),
    bodyNormal: file('body-normal'), headNormal: file('head-normal'), bodyGloss: file('body-gloss'), headGloss: file('head-gloss'),
  }
}

/** Hair is painted on the scalp and also sits on top as strands. Dark areas lose their reflections, so the two match. */
const MATTE = `#include <lights_physical_fragment>
  float shine = smoothstep(0.03, 0.16, max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)));
  material.specularColor *= shine; material.specularF90 *= shine;`

const cut = (plane?: Plane) => (plane ? { clippingPlanes: [plane], clipShadows: true } : {})

/** The gloss maps are bright where the surface shines, so they are read as inverted roughness. */
function skin(map: Texture, normalMap: Texture, gloss: Texture, plane?: Plane) {
  const m = new MeshPhysicalMaterial({ map, normalMap, roughnessMap: gloss, normalScale: new Vector2(0.9, 0.9), roughness: 1, ...cut(plane) })
  m.customProgramCacheKey = () => 'human'
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>',
      'float roughnessFactor = mix(0.8, 0.3, clamp(texture2D(roughnessMap, vRoughnessMapUv).g * 2.4, 0.0, 1.0));')
      .replace('#include <lights_physical_fragment>', MATTE)
  }
  return themed(m, '#ffffff', '#dcdeda')
}

/** Textured person with posable arms and hands. Source and licence: public/human/README.md. */
export function useHuman({ plane, shirt = 'body', who = 'main' }: { plane?: Plane; shirt?: 'body' | 'body-plain'; who?: keyof typeof people }) {
  const { dir, joints, hair: strands } = people[who]
  const buf = useLoader(FileLoader, `${dir}/human.bin`, (l) => l.setResponseType('arraybuffer')) as ArrayBuffer
  const t = useTexture(files(dir, shirt, strands))
  return useMemo(() => {
    for (const k of ['body', 'head', 'hair'] as const) t[k].colorSpace = SRGBColorSpace
    for (const x of Object.values(t)) { x.anisotropy = 8; x.needsUpdate = true }
    const hair = themed(new MeshPhysicalMaterial({ map: t.hair, alphaTest: 0.4, side: DoubleSide, roughness: 0.8, ...cut(plane) }), '#ffffff', '#dcdeda')
    hair.customProgramCacheKey = () => 'human-hair'
    hair.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_fragment>', MATTE) }
    const rig = humanRig(joints)
    const mesh = skinned(parseHuman(buf), [skin(t.body, t.bodyNormal, t.bodyGloss, plane), skin(t.head, t.headNormal, t.headGloss, plane), hair], rig.bones)
    rig.rest()
    // Sinks the hips into the pedestal and lines the shoulders up with the robot's.
    mesh.position.y = -0.065
    return { mesh, rig }
  }, [buf, t, plane, joints])
}
