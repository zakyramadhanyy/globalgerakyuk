'use client'
import { useMemo } from 'react'
import type { Material } from 'three'
import { handClay } from './materials'
import { bodyBones, handBones, poseArm, poseHand, skinned } from '@/lib/figure'
import { useModel } from './parts'

export type Person = ReturnType<typeof usePerson>

/** Skinned mannequin with two posable hands. Its left arm rests at the side. */
export function usePerson(make: () => Material) {
  const body = useModel('body')
  const hand = useModel('hand')
  return useMemo(() => {
    const mat = make()
    // Same clay, with grain sized for the hand model's larger units.
    const skin = Object.assign(handClay(), { clippingPlanes: mat.clippingPlanes, clipShadows: true })
    const rig = bodyBones()
    const mesh = skinned(body, mat, rig.bones)
    const hands = rig.wrists.map((w) => {
      const bones = handBones()
      w.add(skinned(hand, skin, bones))
      poseHand(bones, { curl: [0.25, 0.22, 0.28, 0.33, 0.38], spread: 0.1 })
      return bones
    })
    poseArm(rig, 0, [-0.22, -1, 0.02], [-0.06, -1, 0.22], [1, 0, 0.2])
    poseArm(rig, 1, [0.22, -1, 0.02], [0.06, -1, 0.22], [-1, 0, 0.2])
    return { mesh, rig, hands, mat }
    // The factory is only read once per mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [body, hand])
}
