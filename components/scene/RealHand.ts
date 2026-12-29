'use client'
import { useTexture } from '@react-three/drei'
import { useLoader } from '@react-three/fiber'
import { useMemo } from 'react'
import { FileLoader, SRGBColorSpace, type BufferGeometry } from 'three'
import { parseHand } from '@/lib/hand'

const files = { map: '/hand/skin.webp', normalMap: '/hand/skin-normal.webp' }
const cache = new WeakMap<object, BufferGeometry>()

/** Shape and skin of the textured hand. Source and licence: public/hand/README.md. */
export function useRealHand() {
  const buf = useLoader(FileLoader, '/hand/hand.bin', (l) => l.setResponseType('arraybuffer')) as ArrayBuffer
  const skin = useTexture(files)
  return useMemo(() => {
    let geometry = cache.get(buf)
    if (!geometry) cache.set(buf, (geometry = parseHand(buf)))
    skin.map.colorSpace = SRGBColorSpace
    for (const x of Object.values(skin)) { x.anisotropy = 8; x.needsUpdate = true }
    return { geometry, skin }
  }, [buf, skin])
}
