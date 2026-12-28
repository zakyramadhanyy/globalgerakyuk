import { BufferAttribute, BufferGeometry, MeshBasicMaterial, Vector3 } from 'three'
import { quiet } from '@/lib/scroll'
import { palette, themed } from './materials'

/** A flat strip through `at(u)`, wide enough for the shader to feather its own edges. */
export function ribbon(at: (u: number, p: Vector3, t: Vector3) => void, steps: number, y: number, half = 0.13) {
  const pos = new Float32Array((steps + 1) * 6), path = new Float32Array((steps + 1) * 4), idx: number[] = []
  const p = new Vector3(), t = new Vector3()
  for (let i = 0; i <= steps; i++) {
    const u = i / steps
    at(u % 1, p, t)
    pos.set([p.x - t.z * half, y, p.z + t.x * half, p.x + t.z * half, y, p.z - t.x * half], i * 6)
    path.set([u, half, u, -half], i * 4)
    if (i < steps) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(pos, 3))
  g.setAttribute('path', new BufferAttribute(path, 2))
  g.setIndex(idx)
  return g
}

/**
 * The one line style on the floor. Feathered in screen space, so it stays clean near and far,
 * and it steps back behind the copy. `lit` is the bright stretch of the path.
 */
export function lineMaterial(lit = { value: [0, 1] }) {
  const m = themed(new MeshBasicMaterial({ toneMapped: false, transparent: true, depthWrite: false, side: 2 }), palette.line[0], palette.line[1], 1.55)
  m.customProgramCacheKey = () => 'line'
  m.onBeforeCompile = (s) => {
    s.uniforms.lit = lit
    s.uniforms.quiet = quiet
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 path; varying vec2 vPath;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPath = path;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float lit[2]; uniform vec4 quiet; varying vec2 vPath;
        float span(float u) { return smoothstep(lit[0] - 0.006, lit[0] + 0.006, u) * (1.0 - smoothstep(lit[1] - 0.02, lit[1], u)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float on = max(span(vPath.x), span(vPath.x + 1.0));
        float px = fwidth(vPath.y), w = mix(0.014, 0.03, on), wide = max(w, px * 0.6);
        diffuseColor.a *= (1.0 - smoothstep(wide - px * 0.75, wide + px * 0.75, abs(vPath.y))) * (w / wide) * mix(0.3, 1.0, on);
        vec2 q = (gl_FragCoord.xy - quiet.xy) / quiet.zw;
        diffuseColor.a *= smoothstep(0.75, 1.35, length(q));`)
  }
  return { m, lit }
}

const ringLook = lineMaterial({ value: [-1, 3] }).m
const rings = new Map<number, BufferGeometry>()
/** Ring around a stage, in the same style as the path that runs onto it. */
export function ring(r: number) {
  let geometry = rings.get(r)
  if (!geometry) rings.set(r, (geometry = ribbon((u, p, t) => {
    const a = u * Math.PI * 2
    p.set(Math.cos(a) * r, 0, Math.sin(a) * r)
    t.set(-Math.sin(a), 0, Math.cos(a))
  }, 160, 0.02)))
  return { geometry, material: ringLook }
}
