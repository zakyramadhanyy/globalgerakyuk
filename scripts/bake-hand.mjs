// Turns the MakeHuman base mesh into the textured hand of the opening: `node scripts/bake-hand.mjs <folder>`.
// The folder holds the CC0 files listed in public/hand/README.md.
// hand.bin: u32 vertexCount, u32 indexCount, f32 position*3, i16 normal*4, u8 skinIndex*4, u8 skinWeight*4, u16 index, f32 uv*2.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'

const src = process.argv[2]
const read = (f) => readFileSync(join(src, f), 'utf8')
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const len = (a) => Math.hypot(...a)
const unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
const turn = (v, k, a) => add(add([v[0] * Math.cos(a), v[1] * Math.cos(a), v[2] * Math.cos(a)], cross(k, v), Math.sin(a)), k, dot(k, v) * (1 - Math.cos(a)))

/* ---------- base mesh, shaped as an adult man ---------- */
const V = [], T = [], F = []
let group = ''
for (const line of read('base.obj').split('\n')) {
  const s = line.trim().split(/\s+/)
  if (s[0] === 'v') V.push(s.slice(1, 4).map(Number))
  else if (s[0] === 'vt') T.push(s.slice(1, 3).map(Number))
  else if (s[0] === 'g') group = s[1]
  else if (s[0] === 'f' && group === 'body') F.push(s.slice(1).map((q) => q.split('/').slice(0, 2).map((x) => x - 1)))
}
for (const t of ['asian-male-young', 'universal-male-young-averagemuscle-averageweight'])
  for (const line of read(`${t}.target`).split('\n')) {
    if (!/^\d/.test(line)) continue
    const [i, ...d] = line.trim().split(/\s+/).map(Number)
    V[i] = add(V[i], d)
  }
const rig = JSON.parse(read('default.mhskel'))
const joint = (bone, end) => { const c = rig.joints[rig.bones[`${bone}.R`][end]].map((i) => V[i]); return c.reduce((a, b) => add(a, b), [0, 0, 0]).map((x) => x / c.length) }

/* ---------- hand space: wrist at 0, fingers +y, palm +z, thumb +x ---------- */
const wrist = joint('wrist', 'head'), elbow = joint('lowerarm01', 'head')
const ey = unit(sub(joint('finger3-1', 'head'), wrist))
let ex = sub(joint('finger2-1', 'head'), joint('finger5-1', 'head'))
ex = unit(add(ex, ey, -dot(ex, ey)))
const ez = cross(ex, ey)
const scale = 2.03 / len(sub(joint('finger3-3', 'tail'), wrist))
const local = (p) => { const d = sub(p, wrist); return [dot(d, ex) * scale, dot(d, ey) * scale, dot(d, ez) * scale] }
const P0 = V.map(local)
// The arm hangs at an angle in the source; stand it upright below the wrist.
const down = unit(local(elbow)), axis = unit(cross(down, [0, -1, 0])), bend = Math.acos(-down[1])
const P = P0.map((p) => turn(p, axis, bend * smooth(0.3, -0.45, p[1])))
const joints = [1, 2, 3, 4, 5].map((f) => [local(joint(`finger${f}-1`, 'head')), local(joint(`finger${f}-2`, 'head')), local(joint(`finger${f}-3`, 'head')), local(joint(`finger${f}-3`, 'tail'))])

/** Hinge of each finger, and how far each joint is already bent in the source. */
const hinges = joints.map((p, f) => {
  const d = [0, 1, 2].map((j) => unit(sub(p[j + 1], p[j])))
  const guess = unit(cross(unit(sub(p[3], p[0])), f ? [0, 0, 1] : [-0.75, -0.1, 0.55]))
  const own = cross(d[0], d[2])
  const flex = f && len(own) > 0.12 ? unit(add(unit(own), guess, 0.6)) : guess
  const signed = (a, b) => { const u = unit(add(a, flex, -dot(a, flex))), w = unit(add(b, flex, -dot(b, flex))); return Math.atan2(dot(cross(u, w), flex), dot(u, w)) }
  const flat = unit(sub(p[0], [0, 0, 0]))
  return { flex, rest: f ? [signed([flat[0], flat[1], 0], d[0]), signed(d[0], d[1]), signed(d[1], d[2])] : [0, 0, 0] }
})
console.log('scale', scale.toFixed(3), 'rest bend', hinges.map((h) => h.rest.map((x) => Math.round(x * 57.3)).join('/')))

/* ---------- weights ---------- */
const W = V.map(() => new Float32Array(16))
for (const [name, list] of Object.entries(JSON.parse(read('default_weights.mhw')).weights)) {
  const m = /^finger(\d)-(\d)\.R$/.exec(name)
  for (const [i, w] of list) W[i][m ? 1 + (m[1] - 1) * 3 + +m[2] - 1 : 0] += w
}

/* ---------- right forearm and hand, one round of Catmull-Clark ---------- */
const inHand = ([u, v]) => u > 0.355 && u < 0.56 && v < 0.2
const side = local(elbow)[1] * 0.98
let faces = F.filter((f) => f.every(([v]) => P0[v][1] > side && Math.hypot(P0[v][0], P0[v][2]) < 2.2 && V[v][0] < elbow[0] + 0.3))
  .filter((f) => f.some(([v]) => P[v][1] > -1.86))
  .map((f) => { const uv = f.map(([, t]) => T[t]); return { v: f.map(([v]) => v), uv, hand: uv.every(inHand) } })
const attr = P.map((p, i) => [...p, ...W[i]])
{
  const mean = (list) => { const o = new Array(19).fill(0); for (const a of list) for (let i = 0; i < 19; i++) o[i] += a[i] / list.length; return o }
  const edges = new Map(), around = new Map()
  const ek = (a, b) => (a < b ? `${a},${b}` : `${b},${a}`)
  faces.forEach((f) => {
    f.c = attr.push(mean(f.v.map((v) => attr[v]))) - 1
    f.v.forEach((a, i) => {
      const b = f.v[(i + 1) % f.v.length], k = ek(a, b)
      if (!edges.has(k)) edges.set(k, { a, b, f: [] })
      edges.get(k).f.push(f.c)
      if (!around.has(a)) around.set(a, { f: [], e: [] })
      around.get(a).f.push(f.c)
    })
  })
  for (const e of edges.values()) {
    e.mid = mean([attr[e.a], attr[e.b]])
    e.id = attr.push(e.f.length === 2 ? mean([attr[e.a], attr[e.b], ...e.f.map((c) => attr[c])]) : e.mid) - 1
    around.get(e.a).e.push(e); around.get(e.b).e.push(e)
  }
  const moved = new Map()
  for (const [v, { f, e }] of around) {
    const rim = e.filter((x) => x.f.length < 2)
    if (rim.length) { moved.set(v, mean([attr[v], attr[v], ...rim.slice(0, 2).map((x) => x.mid)])); continue }
    const n = f.length, q = mean(f.map((c) => attr[c])), r = mean(e.map((x) => x.mid))
    moved.set(v, attr[v].map((x, i) => (q[i] + 2 * r[i] + (n - 3) * x) / n))
  }
  for (const [v, a] of moved) attr[v] = a
  const half = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  faces = faces.flatMap((f) => {
    const n = f.v.length, cu = f.uv.reduce((a, b) => [a[0] + b[0] / n, a[1] + b[1] / n], [0, 0])
    return f.v.map((v, i) => {
      const p = (i + n - 1) % n, x = (i + 1) % n
      return { hand: f.hand, v: [v, edges.get(ek(v, f.v[x])).id, f.c, edges.get(ek(f.v[p], v)).id], uv: [f.uv[i], half(f.uv[i], f.uv[x]), cu, half(f.uv[p], f.uv[i])] }
    })
  })
}
const normals = new Map()
for (const f of faces) {
  const n = cross(sub(attr[f.v[2]], attr[f.v[0]]), sub(attr[f.v[3]], attr[f.v[1]]))
  for (const v of f.v) normals.set(v, add(normals.get(v) ?? [0, 0, 0], n))
}

/* ---------- atlas: the hand above, the forearm unrolled below ---------- */
const S = 2048, HAND = 0.71, STRIP = 0.27
const lo = [0.3575, 0.0085], span = [0.1995, 0.1915]
const atlas = (f) => {
  if (f.hand) return f.uv.map(([u, v]) => [((u - lo[0]) / span[0]) * HAND + 0.005, 0.285 + ((v - lo[1]) / span[1]) * HAND])
  const c = f.v.reduce((a, v) => add(a, attr[v], 0.25), [0, 0, 0]), mid = Math.atan2(c[0], c[2])
  return f.v.map((v) => {
    const a = Math.atan2(attr[v][0], attr[v][2]), d = Math.atan2(Math.sin(a - mid), Math.cos(a - mid))
    return [0.01 + ((attr[v][1] + 2.1) / 2.6) * 0.98, STRIP / 2 + 0.002 + ((mid + d) / (2 * Math.PI + 0.7)) * STRIP]
  })
}
const verts = [], index = [], seen = new Map()
for (const f of faces) {
  const uv = atlas(f)
  const id = f.v.map((v, i) => {
    const key = `${v},${uv[i].map((x) => x.toFixed(5))}`
    if (!seen.has(key)) seen.set(key, verts.push({ p: attr[v].slice(0, 3), w: attr[v].slice(3), n: unit(normals.get(v)), uv: uv[i], from: f.uv[i], hand: f.hand, v }) - 1)
    return seen.get(key)
  })
  index.push(id[0], id[1], id[2], id[0], id[2], id[3])
}
const sw = [], si = []
for (const { w } of verts) {
  const top = [...w.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((s, x) => s + x[1], 0) || 1
  const q = top.map((x) => Math.round((x[1] / sum) * 255))
  q[0] += 255 - q.reduce((a, b) => a + b)
  si.push(...top.map((x) => x[0])); sw.push(...q)
}
mkdirSync('public/hand', { recursive: true })
writeFileSync('public/hand/hand.bin', Buffer.concat([
  new Uint32Array([verts.length, index.length]), new Float32Array(verts.flatMap((v) => v.p)), new Int16Array(verts.flatMap((v) => [...v.n.map((x) => Math.round(x * 32767)), 0])),
  new Uint8Array(si), new Uint8Array(sw), new Uint16Array(index), new Uint16Array(index.length % 2), new Float32Array(verts.flatMap((v) => v.uv)),
].map((a) => Buffer.from(a.buffer))))
const short = (x) => +x.toFixed(4)
writeFileSync('lib/hand.json', JSON.stringify(joints.map((p, i) => ({ p: p.map((q) => q.map(short)), flex: hinges[i].flex.map(short), rest: hinges[i].rest.map(short) }))) + '\n')
console.log(verts.length, 'vertices', index.length / 3, 'triangles')

/* ---------- skin ---------- */
const { data: px, info } = await sharp(join(src, 'middleage_lightskinned_male_diffuse2.png')).removeAlpha().raw().toBuffer({ resolveWithObject: true })
const sample = (u, v) => {
  const x = clamp(u * info.width - 0.5, 1, info.width - 3), y = clamp((1 - v) * info.height - 0.5, 1, info.height - 3)
  const x0 = Math.floor(x), y0 = Math.floor(y), o = [0, 0, 0]
  const cubic = (t) => { const a = 1 - t; return [(a * a * a) / 6, (4 - 6 * t * t + 3 * t * t * t) / 6, (4 - 6 * a * a + 3 * a * a * a) / 6, (t * t * t) / 6] }
  const cx = cubic(x - x0), cy = cubic(y - y0)
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    const k = ((y0 + j - 1) * info.width + x0 + i - 1) * 3, w = cx[i] * cy[j]
    for (let c = 0; c < 3; c++) o[c] += px[k + c] * w
  }
  return o
}
const hash = (x, y, z) => { let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
const noise = (x, y, z) => {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = [x - X, y - Y, z - Z].map((t) => t * t * (3 - 2 * t))
  let o = 0
  for (let i = 0; i < 8; i++) o += hash(X + (i & 1), Y + ((i >> 1) & 1), Z + (i >> 2)) * (i & 1 ? f[0] : 1 - f[0]) * ((i >> 1) & 1 ? f[1] : 1 - f[1]) * (i >> 2 ? f[2] : 1 - f[2])
  return o - 0.5
}
/** Cracks between the tiny plates of the skin: 0 in a crack, 1 on a plate. */
const plates = (x, y, z) => {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z)
  let a = 9, b = 9
  for (let k = -1; k < 2; k++) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
    const d = Math.hypot(X + i + hash(X + i, Y + j, Z + k) - x, Y + j + hash(Y + j, Z + k, X + i) - y, Z + k + hash(Z + k, X + i, Y + j) - z)
    if (d < a) { b = a; a = d } else if (d < b) b = d
  }
  return Math.min(1, (b - a) * 2.6)
}
const bump = (x, w) => Math.exp(-(x * x) / (w * w))

// Where the hand's skin ends, its colours carry on into the forearm.
const handVerts = new Set(verts.filter((v) => v.hand).map((v) => v.v))
const rim = verts.filter((v) => !v.hand && handVerts.has(v.v)).map((v) => { const h = verts.find((x) => x.hand && x.v === v.v); return { p: v.p, c: sample(...h.from) } })
const lum = (c) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11

const color = new Float32Array(S * S * 3), height = new Float32Array(S * S), place = new Float32Array(S * S * 3), used = new Uint8Array(S * S)
const texel = (k, p, n, from, isHand) => {
  const [x, y, z] = p
  let c
  if (isHand) c = sample(...from)
  else {
    c = [0, 0, 0]; let sum = 0
    for (const r of rim) { const d = sub(p, r.p), w = 1 / (dot(d, d) + 0.004) ** 2; sum += w; for (let i = 0; i < 3; i++) c[i] += r.c[i] * w }
    c = c.map((v) => v / sum)
  }
  // Crease depth comes from the painted skin.
  let h = 0
  if (isHand) {
    let wide = 0
    for (const [i, j] of [[-6, 0], [6, 0], [0, -6], [0, 6], [-4, -4], [4, 4], [-4, 4], [4, -4]]) wide += lum(sample(from[0] + i / info.width, from[1] + j / info.height)) / 8
    h += clamp((lum(c) - wide) / 255, -0.12, 0.05) * 0.075
  }
  const warp = noise(x * 9, y * 9, z * 9)
  h += plates(x * 62 + warp * 2, y * 62, z * 62) * 0.0011 + noise(x * 30, y * 30, z * 30) * 0.0022

  // Joints: a few folds over the knuckle, one crease inside.
  let near = null, best = 1e9
  joints.forEach((q, f) => { for (let j = 0; j < 3; j++) {
    const a = q[j], d = sub(q[j + 1], a), t = clamp(dot(sub(p, a), d) / dot(d, d)), r = len(sub(p, add(a, d, t)))
    if (r < best) { best = r; near = { f, j, t, d } }
  } })
  const { f, j } = near, q = joints[f], away = cross(unit(near.d), hinges[f].flex), back = dot(n, away)
  if (y > 0.35) for (const J of [1, 2]) {
    if (Math.abs(j - J + 0.5) > 0.6) continue
    const s = dot(sub(p, q[J]), unit(sub(q[J + 1], q[J - 1])))
    h -= smooth(0.25, 0.8, back) * bump(s, J === 1 ? 0.075 : 0.05) * (0.5 + 0.5 * Math.sin(s * 210 + warp * 7)) * 0.0036
    if (f || J > 1) h -= smooth(0.1, 0.7, -back) * (bump(s + warp * 0.05, 0.017) + 0.5 * bump(s - 0.035 + warp * 0.06, 0.012)) * 0.0045
  }
  // Tendons: two cords inside the wrist, four fans on the back of the hand.
  const inner = smooth(0.3, 0.8, n[2]), outer = smooth(0.3, 0.8, -n[2])
  h += inner * (bump(x + 0.02, 0.03) + 0.7 * bump(x - 0.07, 0.026)) * smooth(-1.1, -0.4, y) * smooth(0.12, -0.1, y) * 0.013
  for (let i = 1; i < 5; i++) { const k = q && joints[i][0], t = clamp(y / k[1]); h += outer * bump(x - k[0] * t, 0.028) * smooth(0.15, 0.4, t) * smooth(1.08, 0.85, t) * 0.012 }
  // Veins, a little raised and a little blue.
  let vein = 0
  const path = (at, w) => { vein = Math.max(vein, bump(x - at, w)) }
  if (n[2] > 0) { path(0.17 + 0.05 * Math.sin(y * 3.1) + 0.02 * Math.sin(y * 9), 0.02); path(-0.14 + 0.06 * Math.sin(y * 2.3 + 1) + 0.02 * Math.sin(y * 8), 0.017); path(0.02 + (y + 0.95) * 0.34, 0.015) }
  else { path(0.12 + 0.07 * Math.sin(y * 4), 0.022); path(-0.2 + 0.06 * Math.sin(y * 3.4 + 2), 0.02); path(-0.04 + (y - 0.35) * 0.4, 0.017) }
  vein *= smooth(0.25, 0.7, Math.abs(n[2])) * (n[2] > 0 ? smooth(0.05, -0.25, y) : smooth(0.8, 0.55, y)) * (0.55 + noise(x * 3, y * 3, 5) * 0.9)
  h += vein * 0.006
  const tint = vein * 0.2, blotch = 1 + noise(x * 5, y * 5, z * 5) * 0.07 + noise(x * 16, y * 16, z * 16) * 0.05 + noise(x * 70, y * 70, z * 70) * 0.05
  const flush = noise(x * 7 + 9, y * 7, z * 7) * 7
  const deep = clamp(h * 9, -0.09, 0.03)
  color[k * 3] = (c[0] * (1 - tint * 0.75) + flush) * (blotch + deep * 0.8)
  color[k * 3 + 1] = (c[1] * (1 - tint * 0.3) - flush * 0.4) * (blotch + deep * 1.2)
  color[k * 3 + 2] = (c[2] * (1 - tint * 0.1) - flush * 0.4) * (blotch + deep * 1.3)
  height[k] = h
  place.set(p, k * 3)
  used[k] = 1
}
for (let t = 0; t < index.length; t += 3) {
  const [A, B, C] = [0, 1, 2].map((i) => verts[index[t + i]])
  const xy = [A, B, C].map((v) => [v.uv[0] * S - 0.5, (1 - v.uv[1]) * S - 0.5])
  const area = (xy[1][0] - xy[0][0]) * (xy[2][1] - xy[0][1]) - (xy[2][0] - xy[0][0]) * (xy[1][1] - xy[0][1])
  if (Math.abs(area) < 1e-9) continue
  const mix = (g, a, b, c) => g(A).map((v, i) => v * a + g(B)[i] * b + g(C)[i] * c)
  for (let y = Math.ceil(Math.min(...xy.map((q) => q[1])) - 0.5); y <= Math.max(...xy.map((q) => q[1])) + 0.5; y++)
    for (let x = Math.ceil(Math.min(...xy.map((q) => q[0])) - 0.5); x <= Math.max(...xy.map((q) => q[0])) + 0.5; x++) {
      if (x < 0 || y < 0 || x >= S || y >= S || used[y * S + x]) continue
      const b = ((x - xy[0][0]) * (xy[2][1] - xy[0][1]) - (xy[2][0] - xy[0][0]) * (y - xy[0][1])) / area
      const c = ((xy[1][0] - xy[0][0]) * (y - xy[0][1]) - (x - xy[0][0]) * (xy[1][1] - xy[0][1])) / area, a = 1 - b - c
      if (a < -0.02 || b < -0.02 || c < -0.02) continue
      texel(y * S + x, mix((v) => v.p, a, b, c), unit(mix((v) => v.n, a, b, c)), mix((v) => v.from, a, b, c), A.hand)
    }
}

/* ---------- height to normals, then bleed past the edges ---------- */
const normal = new Float32Array(S * S * 3)
const slope = (k, step) => {
  const a = used[k - step] ? k - step : k, b = used[k + step] ? k + step : k
  if (a === b) return 0
  const d = Math.hypot(place[a * 3] - place[b * 3], place[a * 3 + 1] - place[b * 3 + 1], place[a * 3 + 2] - place[b * 3 + 2])
  return d > 1e-6 && d < 0.05 ? (height[b] - height[a]) / d : 0
}
for (let k = 0; k < S * S; k++) if (used[k]) normal.set(unit([-slope(k, 1), slope(k, S), 1]).map((v) => (v * 0.5 + 0.5) * 255), k * 3)
for (let pass = 0; pass < 14; pass++) {
  const fresh = []
  for (let k = S; k < S * S - S; k++) if (!used[k]) { const f = [k - 1, k + 1, k - S, k + S].find((i) => used[i]); if (f !== undefined) fresh.push([k, f]) }
  for (const [k, f] of fresh) { for (let i = 0; i < 3; i++) { color[k * 3 + i] = color[f * 3 + i]; normal[k * 3 + i] = normal[f * 3 + i] } used[k] = 1 }
}
const blank = [196, 152, 124], flat = [128, 128, 255]
for (let k = 0; k < S * S; k++) if (!used[k]) { color.set(blank, k * 3); normal.set(flat, k * 3) }
const save = async (a, name, quality) => {
  const { size } = await sharp(Buffer.from(Uint8ClampedArray.from(a).buffer), { raw: { width: S, height: S, channels: 3 } }).webp({ quality, effort: 6 }).toFile(`public/hand/${name}.webp`)
  console.log(name, (size / 1024).toFixed(0) + ' KB')
}
await Promise.all([save(color, 'skin', 82), save(normal, 'skin-normal', 80)])
