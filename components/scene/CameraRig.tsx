'use client'
import { useFrame, useThree } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { MathUtils, PerspectiveCamera, QuadraticBezierCurve3, Vector3 } from 'three'
import { COUNT, scroll, smooth } from '@/lib/scroll'
import { headAt, pathPoint } from '@/lib/route'
import { cameraPosition, portrait, shots } from '@/lib/stations'
import { reducedMotion, useStore } from '@/lib/store'
import { focus } from './focus'

const UP = new Vector3(0, 1, 0)

/** An arched path, so the camera swings between stages instead of cutting across. */
function arch(from: Vector3, to: Vector3) {
  const gap = from.distanceTo(to)
  const side = new Vector3().subVectors(to, from).cross(UP).normalize()
  const mid = from.clone().lerp(to, 0.5).addScaledVector(side, gap * 0.18)
  mid.y += gap * 0.16
  return new QuadraticBezierCurve3(from.clone(), mid, to.clone())
}

/** Follows the scroll position from shot to shot and offsets the frame so copy has room. */
export function CameraRig() {
  const camera = useThree((s) => s.camera) as PerspectiveCamera
  const size = useThree((s) => s.size)
  const aspect = size.width / size.height
  const entered = useStore((s) => s.entered)
  const lang = useStore((s) => s.lang)
  const stops = useMemo(() => {
    const copy = document.querySelectorAll<HTMLElement>('[data-copy]')
    return shots.map((s, i) => {
      const look = new Vector3(...s.at)
      if (aspect >= 1) {
        // Phones held sideways have little width to share with the copy, so stand further back.
        const back = size.height <= 500 ? Math.max(1, 2.35 / aspect) : 0
        return { eye: cameraPosition(s, aspect, back ? s.dist * back : undefined), look, off: [s.shift, 0] }
      }
      const text = copy[i]?.firstElementChild as HTMLElement | undefined
      const top = 84 / size.height, bottom = ((text?.offsetTop || size.height * 0.68) - 12) / size.height
      const p = portrait(s, aspect, top, Math.max(top + 0.25, bottom))
      return { eye: cameraPosition(s, aspect, p?.dist), look, off: [0, p?.lift ?? 0] }
    })
    // `entered` measures the copy again once its font has loaded, `lang` when the words change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aspect, size.height, entered, lang])
  const legs = useMemo(() => stops.map((s, i) => arch(s.eye, stops[(i + 1) % COUNT].eye)), [stops])
  const r = useRef({
    base: new Vector3(-20, 5, 19), look: new Vector3(0, 0.8, 0), off: [0, 0], px: 0, py: 0, right: new Vector3(),
    jump: null as typeof scroll.jump, path: null as QuadraticBezierCurve3 | null, look0: new Vector3(), off0: [0, 0], begun: false, tip: new Vector3(),
  }).current

  useFrame(({ pointer }, dt) => {
    const { jump, pos } = scroll
    if (jump) {
      const to = stops[jump.to]
      if (r.jump !== jump) {
        r.jump = jump
        r.begun = true
        r.path = arch(r.base, to.eye)
        r.look0.copy(r.look)
        r.off0 = [...r.off]
      }
      r.path!.v2.copy(to.eye)
      const e = MathUtils.smootherstep(jump.p, 0, 1)
      r.path!.getPoint(e, r.base)
      r.look.lerpVectors(r.look0, to.look, e)
      r.off = r.off0.map((v, i) => MathUtils.lerp(v, to.off[i], e))
    } else if (r.begun || (reducedMotion() && useStore.getState().entered)) {
      r.begun = true
      // Easing inside each leg lets every shot come to rest while the scroll keeps moving.
      const i = Math.floor(pos) % COUNT, a = stops[i], b = stops[(i + 1) % COUNT]
      const e = smooth(0, 1, pos - Math.floor(pos))
      legs[i].getPoint(e, r.base)
      r.look.lerpVectors(a.look, b.look, e)
      // Between distant stages the camera watches the tip of the line, so there is always something to follow.
      const lead = Math.sin(Math.PI * e) ** 2 * Math.min(1, a.look.distanceTo(b.look) / 12) * 0.85
      if (lead > 0.001) r.look.lerp(pathPoint(headAt(pos), r.tip), lead)
      r.off = a.off.map((v, k) => MathUtils.lerp(v, b.off[k], e))
    }
    const still = reducedMotion()
    r.px = MathUtils.damp(r.px, still ? 0 : pointer.x, 2.5, dt)
    r.py = MathUtils.damp(r.py, still ? 0 : pointer.y, 2.5, dt)
    camera.position.copy(r.base)
    camera.lookAt(r.look)
    r.right.set(1, 0, 0).applyQuaternion(camera.quaternion)
    camera.position.addScaledVector(r.right, r.px * 0.35)
    camera.position.y += r.py * 0.25
    camera.lookAt(r.look)
    focus.copy(r.look)
    const { width: w, height: h } = size
    camera.setViewOffset(w, h, -r.off[0] * w, r.off[1] * h, w, h)
  })
  return null
}
