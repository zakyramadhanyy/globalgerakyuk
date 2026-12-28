import {
  Color, DoubleSide, MathUtils, MeshBasicMaterial, MeshPhysicalMaterial, Vector4, type Material, type MeshStandardMaterial,
} from 'three'

/* ---------- theme ---------- */
export const palette = {
  bg: ['#e8eee8', '#07100b'],
  pool: ['#fafcf9', '#15301f'],
  dots: ['#a9bcae', '#2c5a3c'],
  shadow: ['#17301f', '#000000'],
  line: ['#2db84b', '#35d65a'],
} as const

/** 0 = light, 1 = dark. Every material and light reads this single value. */
export const theme = { value: 0 }
type Look = { colors: [Color, Color]; boost: number; opacity?: [number, number] }
const book = new Map<Material, Look>()
const apply = (m: Material, l: Look) => {
  ;(m as MeshStandardMaterial).color.lerpColors(l.colors[0], l.colors[1], theme.value).multiplyScalar(MathUtils.lerp(1, l.boost, theme.value))
  if (l.opacity) m.opacity = MathUtils.lerp(...l.opacity, theme.value)
}

/** Registers a light and dark colour. `boost` lifts the dark colour into bloom range. */
export function themed<T extends Material>(m: T, light: string, dark: string, boost = 1, opacity?: [number, number]) {
  const look: Look = { colors: [new Color(light), new Color(dark)], boost, opacity }
  book.set(m, look)
  apply(m, look)
  return m
}
export function cloneThemed<T extends Material>(m: T) {
  const c = m.clone() as T
  c.onBeforeCompile = m.onBeforeCompile
  c.customProgramCacheKey = m.customProgramCacheKey
  const look = book.get(m)
  if (look) book.set(c, look)
  return c
}
export function paint(k: number) {
  theme.value = k
  book.forEach((l, m) => apply(m, l))
}

/* ---------- surface shader: fine grain, dissolve, pressure ---------- */
const NOISE = `
float h31(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float n3(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z);
}`
type Patch = { key: string; uniforms?: Record<string, { value: unknown }>; head?: string; clip?: string; color?: string }

/** `scale` is grain frequency in object space, `depth` how rough it feels. */
function surface<T extends MeshPhysicalMaterial>(m: T, scale: number, depth: number, p: Patch = { key: 'plain' }) {
  m.customProgramCacheKey = () => `${p.key}:${scale}:${depth}`
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, p.uniforms, { dark: theme })
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRest; varying vec3 vRestN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position; vRestN = normal;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vRest; varying vec3 vRestN; uniform float dark;\n${NOISE}\n${p.head ?? ''}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${p.clip ?? ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        vec3 gp = vRest * ${scale.toFixed(1)};
        float gFade = 1.0 - smoothstep(0.35, 1.1, max(length(dFdx(gp)), length(dFdy(gp))));
        float g0 = n3(gp);
        roughnessFactor = clamp(roughnessFactor + (n3(vRest * ${(scale * 0.12).toFixed(2)}) - 0.5) * 0.05, 0.05, 1.0);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec3 gn = vec3(n3(gp + 7.1), n3(gp + 19.7), g0) - 0.5;
        normal = normalize(normal + gn * ${depth.toFixed(3)} * gFade);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${p.color ?? ''}`)
  }
  return m
}

/** Satin clay used for people and hands. */
const clayBase = () => new MeshPhysicalMaterial({ roughness: 0.52, metalness: 0, clearcoat: 0.22, clearcoatRoughness: 0.45, sheen: 0.25, sheenRoughness: 0.6 })
const clayLook = ['#e3e9e3', '#93a699'] as const
export const clay = () => themed(surface(clayBase(), 150, 0.08), ...clayLook)
export const handClay = () => themed(surface(clayBase(), 30, 0.08), ...clayLook)

// Strap ribbons are single-sided strips, so they need both faces.
const both = <T extends Material>(m: T) => Object.assign(m, { side: DoubleSide })
const satin = (roughness: number, metalness: number, clearcoat = 0.4) =>
  surface(new MeshPhysicalMaterial({ roughness, metalness, clearcoat, clearcoatRoughness: 0.35 }), 60, 0.07)

export const shared = {
  stage: themed(Object.assign(satin(0.8, 0, 0), { specularIntensity: 0.35 }), '#e2e9e3', '#0c2415'),
  metal: themed(satin(0.3, 0.9), '#cfd8d1', '#8ea396'),
  white: themed(satin(0.34, 0.02, 0.6), '#f4f7f4', '#b4c2b9'),
  deep: themed(satin(0.34, 0.25, 0.6), '#0f5c2e', '#14763b'),
  ink: themed(satin(0.24, 0.3, 0.9), '#10241a', '#0c1a12'),
  strap: themed(both(satin(0.75, 0, 0)), '#164a2a', '#1a5f35'),
  green: themed(satin(0.4, 0.05, 0.6), '#2db84b', '#1f9a3c'),
  red: themed(satin(0.4, 0.05, 0.6), '#f03a2e', '#c93026'),
  glass: themed(new MeshPhysicalMaterial({ roughness: 0.06, metalness: 0, clearcoat: 1, transparent: true, depthWrite: false }), '#cfe0d4', '#bfe8cc', 1, [0.22, 0.14]),
  line: themed(new MeshBasicMaterial({ toneMapped: false }), palette.line[0], palette.line[1], 1.55),
  arrow: themed(new MeshBasicMaterial({ toneMapped: false }), '#f03a2e', '#ff4a3d', 1.5),
  ghost: themed(new MeshBasicMaterial({ transparent: true, wireframe: true, toneMapped: false }), '#2db84b', '#35d65a', 1, [0.55, 0.5]),
}

/** Clay that vanishes above `sweep` in rest space, with a green edge. */
export function dissolveMaterial() {
  const sweep = { value: 3 }
  const mat = themed(surface(clayBase(), 30, 0.08, {
    key: 'dissolve',
    uniforms: { sweep },
    head: 'uniform float sweep; float edge;',
    clip: `edge = sweep + 0.05 * sin(vRest.x * 17.0) + 0.04 * sin(vRest.z * 23.0 + vRest.x * 9.0) - vRest.y;
      if (edge < 0.0) discard;`,
    color: `float rimE = smoothstep(0.11, 0.0, edge);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.03, 0.48, 0.07), rimE);
      totalEmissiveRadiance += vec3(0.05, 1.5, 0.2) * rimE * dark;`,
  }), ...clayLook)
  return { mat, sweep }
}

/** Rest-space contact points: xyz and radius. Fingertips, finger pads, palm. */
const CONTACTS = [
  [0.75, 0.96, 0.27, 0.16], [0.475, 1.82, 0.07, 0.15], [0.115, 1.96, 0.07, 0.15], [-0.25, 1.84, 0.07, 0.15], [-0.585, 1.5, 0.06, 0.13],
  [0.43, 1.5, 0.08, 0.15], [0.105, 1.62, 0.08, 0.16], [-0.225, 1.5, 0.08, 0.15], [-0.52, 1.26, 0.07, 0.13],
  [0.2, 0.82, 0.12, 0.26], [-0.2, 0.78, 0.12, 0.26], [0.32, 0.36, 0.2, 0.22],
].map((c) => new Vector4(...(c as [number, number, number, number])))

/** Sensor grid on the palm side: green at rest, through amber to logo red under load. */
export function pressureMaterial() {
  const grip = { value: 0 }, time = { value: 0 }
  const n = CONTACTS.length
  const mat = themed(surface(clayBase(), 30, 0.08, {
    key: 'pressure',
    uniforms: { grip, time, contacts: { value: CONTACTS } },
    head: `uniform float grip; uniform float time; uniform vec4 contacts[${n}];`,
    color: `float heat = 0.0;
      for (int i = 0; i < ${n}; i++) {
        float d = distance(vRest, contacts[i].xyz) / contacts[i].w;
        heat += exp(-d * d * 1.4) * (0.94 + 0.06 * sin(time * 3.0 + float(i) * 1.7));
      }
      float side = smoothstep(0.05, 0.45, vRestN.z) * smoothstep(-0.25, 0.05, vRest.y);
      heat = clamp(heat * (0.1 + grip * 1.05), 0.0, 1.0) * side;
      float dotMask = smoothstep(0.34, 0.25, length(fract(vRest.xy / 0.062) - 0.5)) * side;
      vec3 ramp = mix(vec3(0.02, 0.36, 0.06), vec3(0.03, 0.55, 0.08), smoothstep(0.05, 0.35, heat));
      ramp = mix(ramp, vec3(1.0, 0.5, 0.03), smoothstep(0.38, 0.65, heat));
      ramp = mix(ramp, vec3(0.9, 0.05, 0.03), smoothstep(0.62, 0.95, heat));
      float amount = smoothstep(0.1, 0.55, heat);
      diffuseColor.rgb = mix(diffuseColor.rgb, ramp, max(amount * 0.72, dotMask * (0.6 + 0.4 * grip)));
      totalEmissiveRadiance += ramp * (amount * 0.35 + dotMask * (0.2 + heat * 0.8)) * mix(0.35, 1.0, dark);`,
  }), ...clayLook)
  return { mat, grip, time }
}
