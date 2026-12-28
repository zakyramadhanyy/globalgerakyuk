// Meshes signed-distance shapes into skinned binaries: `npm run bake`.
// File layout: u32 vertexCount, u32 indexCount, f32 position*3, i16 normal*4, u8 skinIndex*4, u8 skinWeight*4, u16 index.
import { writeFileSync, mkdirSync } from 'node:fs'
import { FINGERS, BODY_BONES } from '../lib/rig.mjs'

const smin = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k
  return Math.min(a, b) - h * h * k * 0.25
}

/** Tapered capsule, optionally evaluated in a stretched space. */
const cone = (a, b, ra, rb, s = [1, 1, 1]) => {
  const A = a.map((v, i) => v / s[i])
  const B = b.map((v, i) => v / s[i])
  const d = B.map((v, i) => v - A[i])
  const dd = d[0] * d[0] + d[1] * d[1] + d[2] * d[2] || 1e-9
  const m = Math.min(...s)
  return (x, y, z) => {
    const px = x / s[0] - A[0], py = y / s[1] - A[1], pz = z / s[2] - A[2]
    const t = Math.min(1, Math.max(0, (px * d[0] + py * d[1] + pz * d[2]) / dd))
    return (Math.hypot(px - d[0] * t, py - d[1] * t, pz - d[2] * t) - (ra + (rb - ra) * t)) * m
  }
}
const blend = (list, k) => (x, y, z) => {
  let d = list[0](x, y, z)
  for (let i = 1; i < list.length; i++) d = smin(d, list[i](x, y, z), k)
  return d
}

/* ---------- hand ---------- */
const flat = [1, 1, 0.72]
const palm = blend(
  [
    cone([0, -1.9, 0], [0, -0.1, 0], 0.3, 0.215, [1, 1, 0.82]),
    ...FINGERS.slice(1).map((f) => cone([f.p[0][0] * 0.45, 0.05, 0], f.p[0], 0.2, f.r[0] * 1.2, flat)),
    cone([0.12, 0.15, 0.05], [0.4, 0.46, 0.12], 0.17, 0.14),
    cone([-0.2, 0.2, 0.05], [-0.32, 0.55, 0.04], 0.15, 0.13),
  ],
  0.12,
)
const fingers = FINGERS.map((f) => blend([0, 1, 2].map((i) => cone(f.p[i], f.p[i + 1], f.r[i], f.r[i + 1])), 0.03))
const hand = (x, y, z) => {
  const p = palm(x, y, z)
  let d = 1e9
  for (let i = 0; i < 5; i++) d = Math.min(d, smin(p, fingers[i](x, y, z), i ? 0.06 : 0.12))
  return Math.max(d, -1.8 - y)
}
const handChains = FINGERS.map((f, fi) => [0, 1, 2].map((j) => ({ bone: 1 + fi * 3 + j, d: cone(f.p[j], f.p[j + 1], 0, 0) })))
const palmLine = blend(FINGERS.slice(1).map((f) => cone([0, 0, 0], f.p[0].map((v, i) => (i === 1 ? v - 0.12 : v)), 0, 0)), 0.001)
const handWeights = (x, y, z) => {
  let chain = handChains[0], best = 1e9
  handChains.forEach((c, i) => {
    const d = fingers[i](x, y, z)
    if (d < best) { best = d; chain = c }
  })
  const w = [[0, 1 / (palmLine(x, y, z) + 0.02) ** 4]]
  // The forearm and wrist never follow the fingers.
  const t = Math.min(1, Math.max(0, (y + 0.02) / 0.34))
  const free = t * t * (3 - 2 * t)
  for (const c of chain) w.push([c.bone, free / (c.d(x, y, z) + 0.02) ** 4])
  return w
}

/* ---------- body ---------- */
const [, , rU, rF, lU, lF] = BODY_BONES
const torso = blend(
  [
    cone([0, 0.6, 0], [0, 0.98, 0], 0.15, 0.145, [1.12, 1, 0.78]),
    cone([0, 1.08, 0.005], [0, 1.24, -0.005], 0.158, 0.165, [1.16, 1, 0.82]),
    cone([-0.15, 1.355, -0.015], [0.15, 1.355, -0.015], 0.07, 0.07),
    cone([0, 1.34, -0.015], [0, 1.55, 0.01], 0.062, 0.052),
  ],
  0.07,
)
const headShape = blend(
  [
    cone([0, 1.7, -0.012], [0, 1.72, -0.012], 0.098, 0.098, [0.86, 1.06, 1.04]),
    cone([0, 1.6, 0.04], [0, 1.64, 0.03], 0.05, 0.062, [0.95, 1, 1]),
    cone([0, 1.672, 0.092], [0, 1.645, 0.105], 0.008, 0.013),
  ],
  0.045,
)
const limb = (up, fo) => blend([cone(up.a, up.b, 0.062, 0.043), cone(fo.a, fo.b, 0.044, 0.026)], 0.03)
const armR = limb(rU, rF)
const armL = limb(lU, lF)
const body = (x, y, z) => {
  let d = smin(torso(x, y, z), headShape(x, y, z), 0.035)
  d = smin(d, armR(x, y, z), 0.05)
  d = smin(d, armL(x, y, z), 0.05)
  return Math.max(d, 0.74 - y)
}
const bodySegs = BODY_BONES.map((b) => cone(b.a, b.b, 0, 0))
const bodyWeights = (x, y, z) => {
  const side = x < 0 ? [2, 3] : [4, 5]
  const w = [[0, 1 / (Math.max(torso(x, y, z), 0) + 0.02) ** 4], [1, y > 1.5 ? 1 / (bodySegs[1](x, y, z) * 0.25 + 0.02) ** 4 : 0]]
  for (const i of side) w.push([i, 1 / (Math.max(bodySegs[i](x, y, z) - 0.035, 0) + 0.02) ** 4])
  // The shoulder cap follows the torso until past the joint.
  if (Math.abs(x) < 0.17) { w[2][1] *= 0.05; w[3][1] = 0 }
  if (y > 1.5) { w[2][1] = 0; w[3][1] = 0 }
  return w
}

/* ---------- surface nets ---------- */
function mesh(sdf, weights, min, max, h) {
  const n = min.map((v, i) => Math.ceil((max[i] - v) / h) + 1)
  const id = (i, j, k) => i + n[0] * (j + n[1] * k)
  const f = new Float32Array(n[0] * n[1] * n[2])
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++)
    f[id(i, j, k)] = sdf(min[0] + i * h, min[1] + j * h, min[2] + k * h)
  const vid = new Int32Array(f.length).fill(-1)
  const pos = [], idx = []
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    let c = 0, sx = 0, sy = 0, sz = 0
    const g = (a, b, d) => f[id(i + a, j + b, k + d)]
    const edge = (a, b) => {
      const va = g(...a), vb = g(...b)
      if (va < 0 === vb < 0) return
      const t = va / (va - vb)
      sx += a[0] + (b[0] - a[0]) * t; sy += a[1] + (b[1] - a[1]) * t; sz += a[2] + (b[2] - a[2]) * t; c++
    }
    for (const u of [0, 1]) for (const v of [0, 1]) {
      edge([0, u, v], [1, u, v]); edge([u, 0, v], [u, 1, v]); edge([u, v, 0], [u, v, 1])
    }
    if (!c) continue
    vid[id(i, j, k)] = pos.length / 3
    pos.push(min[0] + (i + sx / c) * h, min[1] + (j + sy / c) * h, min[2] + (k + sz / c) * h)
  }
  const quad = (a, b, c, d, flip) => (flip ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d))
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
    const s = f[id(i, j, k)] < 0
    if (s !== f[id(i + 1, j, k)] < 0) quad(vid[id(i, j - 1, k - 1)], vid[id(i, j, k - 1)], vid[id(i, j, k)], vid[id(i, j - 1, k)], !s)
    if (s !== f[id(i, j + 1, k)] < 0) quad(vid[id(i - 1, j, k - 1)], vid[id(i - 1, j, k)], vid[id(i, j, k)], vid[id(i, j, k - 1)], !s)
    if (s !== f[id(i, j, k + 1)] < 0) quad(vid[id(i - 1, j - 1, k)], vid[id(i, j - 1, k)], vid[id(i, j, k)], vid[id(i - 1, j, k)], !s)
  }
  const nv = pos.length / 3
  if (nv > 65535) throw new Error('too many vertices: ' + nv)
  const normal = new Int16Array(nv * 4), si = new Uint8Array(nv * 4), sw = new Uint8Array(nv * 4)
  const e = h * 0.6
  for (let v = 0; v < nv; v++) {
    const [x, y, z] = pos.slice(v * 3, v * 3 + 3)
    const g = [sdf(x + e, y, z) - sdf(x - e, y, z), sdf(x, y + e, z) - sdf(x, y - e, z), sdf(x, y, z + e) - sdf(x, y, z - e)]
    const l = Math.hypot(...g) || 1
    g.forEach((c, i) => (normal[v * 4 + i] = Math.round((c / l) * 32767)))
    const w = weights(x, y, z)
    const sum = w.reduce((a, b) => a + b[1], 0)
    let left = 255, big = 0
    w.forEach(([bone, value], i) => {
      si[v * 4 + i] = bone
      sw[v * 4 + i] = Math.round((value / sum) * 255)
      left -= sw[v * 4 + i]
      if (value > w[big][1]) big = i
    })
    sw[v * 4 + big] += left
  }
  const index = new Uint16Array(idx)
  return { nv, tris: idx.length / 3, buffer: Buffer.concat([new Uint32Array([nv, index.length]), new Float32Array(pos), normal, si, sw, index].map((a) => Buffer.from(a.buffer))) }
}

/* ---------- chest strap: rings marched onto the body surface ---------- */
function ring(c, u, v, from, to, steps) {
  const out = []
  for (let i = 0; i <= steps; i++) {
    const t = from + ((to - from) * i) / steps
    const d = [0, 1, 2].map((a) => u[a] * Math.cos(t) + v[a] * Math.sin(t))
    let r = 0.45
    for (let s = 0; s < 80; s++) {
      const q = torso(c[0] + d[0] * r, c[1] + d[1] * r, c[2] + d[2] * r) - 0.007
      if (q < 0.0004) break
      r -= q * 0.8
    }
    out.push([0, 1, 2].map((a) => +(c[a] + d[a] * r).toFixed(4)))
  }
  return out
}
const straps = [
  ring([0, 1.12, 0], [0, 0, 1], [1, 0, 0], 0, Math.PI * 2, 72),
  ring([0.1, 1.12, 0], [0.03, 0, 1], [0.0, 1, 0], 0, Math.PI, 48),
  ring([-0.1, 1.12, 0], [-0.03, 0, 1], [0.0, 1, 0], 0, Math.PI, 48),
]

mkdirSync('public/models', { recursive: true })
for (const [name, args] of Object.entries({
  hand: [hand, handWeights, [-0.8, -1.9, -0.4], [1.0, 2.2, 0.5], 0.026],
  body: [body, bodyWeights, [-0.68, 0.7, -0.26], [0.68, 1.88, 0.26], 0.0125],
})) {
  const m = mesh(...args)
  writeFileSync(`public/models/${name}.bin`, m.buffer)
  console.log(name, m.nv, 'vertices', m.tris, 'triangles', (m.buffer.length / 1024).toFixed(0) + ' KB')
}
writeFileSync('lib/straps.json', JSON.stringify(straps))
