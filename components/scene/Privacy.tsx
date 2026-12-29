'use client'
import { useFrame, useThree } from '@react-three/fiber'
import { useMemo } from 'react'
import { spots } from '@/lib/stations'
import { reducedMotion } from '@/lib/store'
import { useHuman } from './Human'
import { isLive, Pedestal } from './parts'

type Human = ReturnType<typeof useHuman>

/** Both arms hang loosely, with the elbows a little bent. */
function relax({ rig }: Human, bend: number) {
  for (const side of [0, 1] as const) {
    const out = side ? 1 : -1
    rig.arm(side, [out * 0.2, -1, -0.04], [out * 0.08, -1, bend], [-out, 0, 0.1])
    rig.hand(side, { curl: [0.25, 0.3, 0.36, 0.4, 0.44], spread: 0.1 })
  }
}

export function Privacy() {
  const centre = useHuman({})
  const woman = useHuman({ who: 'woman' })
  const man = useHuman({ who: 'man' })
  const portrait = useThree((s) => s.size.width < s.size.height)
  useMemo(() => [centre, woman, man].forEach((p, i) => relax(p, [0.3, 0.34, 0.24][i])), [centre, woman, man])

  // Everyone stands still but alive: slow glances and the odd blink.
  useFrame(({ clock }) => {
    if (!isLive(6)) return
    const t = reducedMotion() ? 2 : clock.elapsedTime
    ;[centre, woman, man].forEach((p, i) => p.rig.blink(t + i * 1.4))
    centre.rig.look(0.03 + Math.sin(t * 0.5) * 0.03, Math.sin(t * 0.31) * 0.12)
    woman.rig.look(0.02 + Math.sin(t * 0.43 + 1) * 0.03, Math.sin(t * 0.27 + 2) * 0.16)
    man.rig.look(0.02 + Math.sin(t * 0.39 + 4) * 0.03, Math.sin(t * 0.33 + 5) * 0.16)
  })

  return (
    <group position={spots.privacy} rotation-y={0.12}>
      <Pedestal r={1.05} h={0.4} />
      <group scale={2.3} position-y={-1.13}>
        <primitive object={centre.mesh} />
      </group>
      {([[-1.75, -1.5, 0.3, woman], [1.66, -1.7, -0.3, man]] as const).map(([x, z, turn, p]) => (
        <group key={x} position={portrait ? [x * 0.62, 0, z * 1.7] : [x, 0, z]} rotation-y={turn}>
          <Pedestal r={0.85} h={0.24} />
          <group scale={2.05} position-y={-1.11}>
            <primitive object={p.mesh} />
          </group>
        </group>
      ))}
    </group>
  )
}
