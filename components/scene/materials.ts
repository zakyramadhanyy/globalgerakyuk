import {
  Color, DoubleSide, MathUtils, MeshBasicMaterial, MeshPhysicalMaterial, Vector2, Vector3, Vector4, type Material, type MeshStandardMaterial, type Texture,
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

const satin = (roughness: number, metalness: number, clearcoat = 0.4) =>
  surface(new MeshPhysicalMaterial({ roughness, metalness, clearcoat, clearcoatRoughness: 0.35 }), 60, 0.07)

export const shared = {
  stage: themed(Object.assign(satin(0.8, 0, 0), { specularIntensity: 0.35 }), '#e2e9e3', '#0c2415'),
  metal: themed(satin(0.3, 0.9), '#cfd8d1', '#8ea396'),
  white: themed(satin(0.34, 0.02, 0.6), '#f4f7f4', '#b4c2b9'),
  deep: themed(satin(0.34, 0.25, 0.6), '#0f5c2e', '#14763b'),
  cloth: themed(satin(0.9, 0, 0), '#164a2a', '#1a5f35'),
  ink: themed(satin(0.24, 0.3, 0.9), '#10241a', '#0c1a12'),
  green: themed(satin(0.4, 0.05, 0.6), '#2db84b', '#1f9a3c'),
  red: themed(satin(0.4, 0.05, 0.6), '#f03a2e', '#c93026'),
  glass: themed(new MeshPhysicalMaterial({ roughness: 0.06, metalness: 0, clearcoat: 1, transparent: true, depthWrite: false }), '#cfe0d4', '#bfe8cc', 1, [0.22, 0.14]),
  line: themed(new MeshBasicMaterial({ toneMapped: false }), palette.line[0], palette.line[1], 1.55),
  arrow: themed(new MeshBasicMaterial({ toneMapped: false }), '#f03a2e', '#ff4a3d', 1.5),
  ghost: themed(new MeshBasicMaterial({ transparent: true, wireframe: true, toneMapped: false }), '#2db84b', '#35d65a', 1, [0.55, 0.5]),
}

/** Woven strap: `uv` is metres along it and 0..1 across it. Two rows of stitching run near the edges. */
export const webbing = (() => {
  const m = new MeshPhysicalMaterial({ roughness: 0.72, sheen: 0.4, sheenRoughness: 0.5, side: DoubleSide })
  m.defines = { ...m.defines, USE_UV: '' }
  return themed(surface(m, 60, 0.04, {
    key: 'webbing',
    color: `float px = max(fwidth(vUv.x), 1e-5);
      float rib = 0.5 + 0.5 * sin((vUv.x / 0.0062 + abs(vUv.y - 0.5) * 3.0) * 6.2832);
      diffuseColor.rgb *= mix(1.0, 0.72 + 0.5 * rib, 1.0 - smoothstep(0.0015, 0.0031, px));
      float row = abs(abs(vUv.y - 0.5) - 0.36), wy = fwidth(vUv.y);
      float dash = mix(0.6, smoothstep(0.25, 0.35, abs(fract(vUv.x / 0.011) - 0.5) + 0.12), 1.0 - smoothstep(0.002, 0.005, px));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.75, 0.24), (1.0 - smoothstep(0.022, 0.022 + wy, row)) * dash * 0.85);`,
  }), '#124a28', '#135c30')
})()

type Skin = { map: Texture; normalMap: Texture }
const skinBase = (maps: Skin) => new MeshPhysicalMaterial({ ...maps, normalScale: new Vector2(1, 1), roughness: 0.5, specularIntensity: 0.7, sheen: 0.35, sheenRoughness: 0.5, sheenColor: '#ff9a7a' })
const skinLook = ['#ffffff', '#f0e6e0'] as const

/** Skin that vanishes above `sweep` in rest space, with a green edge. */
export function dissolveMaterial(maps: Skin) {
  const sweep = { value: 3 }
  const mat = themed(surface(skinBase(maps), 90, 0.05, {
    key: 'dissolve',
    uniforms: { sweep },
    head: 'uniform float sweep; float edge;',
    clip: `edge = sweep + 0.05 * sin(vRest.x * 17.0) + 0.04 * sin(vRest.z * 23.0 + vRest.x * 9.0) - vRest.y;
      if (edge < 0.0) discard;`,
    color: `float rimE = smoothstep(0.11, 0.0, edge);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.03, 0.48, 0.07), rimE);
      totalEmissiveRadiance += vec3(0.05, 1.5, 0.2) * rimE * dark;`,
  }), ...skinLook)
  return { mat, sweep }
}

const RAMP = `vec3 heatRamp(float h) {
  vec3 c = mix(vec3(0.02, 0.36, 0.06), vec3(0.03, 0.6, 0.08), smoothstep(0.05, 0.35, h));
  c = mix(c, vec3(1.0, 0.5, 0.03), smoothstep(0.35, 0.6, h));
  return mix(c, vec3(0.95, 0.05, 0.02), smoothstep(0.6, 0.92, h));
}`

/** Skin with a printed sensor grid on the palm side: green at rest, through amber to logo red under load. */
export function pressureMaterial(maps: Skin, pads: { at: Vector3; n: Vector3; size: number }[]) {
  const grip = { value: 0 }, time = { value: 0 }
  const n = pads.length
  const mat = themed(surface(skinBase(maps), 90, 0.05, {
    key: 'pressure',
    uniforms: { grip, time, pads: { value: pads.map((p) => new Vector4(...p.at.toArray(), p.size)) }, faces: { value: pads.map((p) => p.n) } },
    head: `uniform float grip; uniform float time; uniform vec4 pads[${n}]; uniform vec3 faces[${n}];\n${RAMP}`,
    color: `float heat = 0.0, near = 0.0;
      for (int i = 0; i < ${n}; i++) {
        float d = distance(vRest, pads[i].xyz) / pads[i].w, f = smoothstep(0.0, 0.55, dot(vRestN, faces[i]));
        heat += f * exp(-d * d * 1.5) * (0.93 + 0.07 * sin(time * 3.0 + float(i) * 1.7));
        near = max(near, f * smoothstep(2.0, 1.2, d));
      }
      heat = clamp(heat * grip * 1.1, 0.0, 1.0);
      // Laid out on the unwrapped skin, so the grid keeps its shape around the thumb and fingers.
      vec2 grid = vMapUv / 0.0165;
      float r = length(fract(grid) - 0.5), aa = length(fwidth(grid));
      float dotMask = smoothstep(0.24 + 0.06 * grip + aa * 0.4, 0.24 + 0.06 * grip - aa * 0.4, r) * near;
      vec3 ramp = heatRamp(heat);
      float amount = smoothstep(0.12, 0.6, heat);
      diffuseColor.rgb = mix(diffuseColor.rgb, ramp, max(amount * 0.62, dotMask * (0.62 + 0.38 * grip)));
      totalEmissiveRadiance += ramp * (amount * 0.3 + dotMask * (0.12 + heat * 0.9)) * mix(0.35, 1.0, dark);`,
  }), ...skinLook)
  return { mat, grip, time }
}

/** Glass that shows a warm print where each fingertip presses. `spots` are in the cup's own space. */
export function touchedGlass(spots: Vector3[], grip: { value: number }) {
  const m = cloneThemed(shared.glass)
  m.customProgramCacheKey = () => `glass:${spots.length}`
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { spots: { value: spots }, grip })
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vAt; uniform vec3 spots[${spots.length}]; uniform float grip;\n${RAMP}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float press = 0.0;
        for (int i = 0; i < ${spots.length}; i++) { vec3 q = (vAt - spots[i]) / 0.12; press = max(press, exp(-dot(q, q))); }
        press *= grip;
        vec3 print = heatRamp(press);
        float shown = smoothstep(0.08, 0.7, press);
        diffuseColor = mix(diffuseColor, vec4(print, 0.7), shown);
        totalEmissiveRadiance += print * shown * 0.35;`)
  }
  return m
}
