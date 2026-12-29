// Turns a Microsoft Rocketbox avatar into light files for the web: `node scripts/bake-human.mjs <folder with the .fbx and .tga files> [name]`.
// Without a name it writes the main person. With one, a smaller version for the background goes to public/human/<name> and lib/human-<name>.json.
// human.bin: u32 vertexCount, u32 indexCount * 3 (body, head, hair), f32 position*3, f32 uv*2, i16 normal*4, u8 skinIndex*4, u8 skinWeight*4, u16 index.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'

globalThis.window = globalThis.self = globalThis
// FBXLoader asks for image elements; the textures are converted separately below.
globalThis.document = { createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }) }
const { Matrix3, Vector3 } = await import('three')
const { FBXLoader } = await import('three/examples/jsm/loaders/FBXLoader.js')

const [, , src, name] = process.argv
const dir = join('public/human', name ?? '')
const sources = readdirSync(src)
const file = readFileSync(join(src, sources.find((f) => f.endsWith('_facial.fbx'))))
const root = new FBXLoader().parse(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength), '')
root.updateMatrixWorld(true)
let mesh
root.traverse((o) => { if (o.isSkinnedMesh) mesh = o })

/* ---------- skeleton: only the joints that move ---------- */
const JOINTS = [['torso', -1, 'Bip01_Spine2'], ['neck', 0, 'Bip01_Neck'], ['head', 1, 'Bip01_Head'], ['lidR', 2, 'Bip01_REyeBlinkTop'], ['lidL', 2, 'Bip01_LEyeBlinkTop']]
for (const s of ['R', 'L']) {
  const at = JOINTS.length
  JOINTS.push([`upper${s}`, 0, `Bip01_${s}_UpperArm`], [`fore${s}`, at, `Bip01_${s}_Forearm`], [`twist${s}`, at + 1, null], [`hand${s}`, at + 1, `Bip01_${s}_Hand`])
  for (let f = 0; f < 5; f++) for (let j = 0; j < 3; j++) JOINTS.push([`f${f}${j}${s}`, j ? JOINTS.length - 1 : at + 3, `Bip01_${s}_Finger${f}${j || ''}`])
}
const place = (n) => new Vector3().setFromMatrixPosition(root.getObjectByName(n).matrixWorld).multiplyScalar(0.01)
const joints = JOINTS.map(([name, parent, from]) => ({ name, parent, at: place(from ?? `Bip01_${name.at(-1)}_Forearm`) }))
const index = new Map(JOINTS.flatMap(([, , from], i) => (from ? [[from, i]] : [])))
const joint = mesh.skeleton.bones.map((b) => {
  for (let o = b; o; o = o.parent) if (index.has(o.name)) return index.get(o.name)
  return 0
})

/* ---------- geometry ---------- */
const g = mesh.geometry
const { position: P, normal: N, uv: U, skinIndex: SI, skinWeight: SW } = g.attributes
const nm = new Matrix3().getNormalMatrix(mesh.matrixWorld)
const part = [].concat(mesh.material).map((m) => (/opac/i.test(m.name) ? 2 : /head/i.test(m.name) ? 1 : 0))
console.log([].concat(mesh.material).map((m, i) => `${m.name} -> ${part[i]}`))
const FLOOR = 0.6 // everything below stands inside the pedestal
const seen = new Map(), out = { p: [], u: [], n: [], i: [], w: [] }, tris = [[], [], []]
const v = new Vector3()
// The scanned face is stern. Lifting the mouth corners and inner brows a few millimetres relaxes it.
const SOFTEN = { MouthCorner: [0.0012, 0.0042, -0.001], Cheek: [0, 0.0018, 0], InnerEyebrow: [0, 0.0032, 0], MMiddleEyebrow: [0, 0.0025, 0], OuterEyebrow: [0, 0.0012, 0] }
const soften = mesh.skeleton.bones.map((b) => Object.entries(SOFTEN).find(([n]) => b.name.endsWith(n))?.[1])
const vertex = (k) => {
  v.fromBufferAttribute(P, k).applyMatrix4(mesh.matrixWorld).multiplyScalar(0.01)
  const p = v.toArray()
  for (let c = 0; c < 4; c++) {
    const by = soften[SI.getComponent(k, c)], amount = SW.getComponent(k, c)
    if (by) for (let a = 0; a < 3; a++) p[a] += by[a] * amount * (a ? 1 : Math.sign(v.x))
  }
  const n = v.fromBufferAttribute(N, k).applyMatrix3(nm).normalize().toArray()
  const key = [...p, ...n, U.getX(k), U.getY(k)].map((x) => x.toFixed(4)).join()
  if (seen.has(key)) return seen.get(key)
  const w = new Map()
  for (let c = 0; c < 4; c++) {
    const j = joint[SI.getComponent(k, c)], amount = SW.getComponent(k, c)
    const s = /^fore(.)/.exec(joints[j].name)
    if (!s) { w.set(j, (w.get(j) ?? 0) + amount); continue }
    // Forearm skin turns gradually from the elbow to the wrist.
    const a = joints[j].at, b = joints[j + 2].at, d = b.clone().sub(a)
    const t = Math.min(1, Math.max(0, (new Vector3(...p).sub(a).dot(d) / d.lengthSq() - 0.1) / 0.85))
    w.set(j, (w.get(j) ?? 0) + amount * (1 - t))
    w.set(j + 1, (w.get(j + 1) ?? 0) + amount * t)
  }
  const top = [...w].sort((a, b) => b[1] - a[1]).slice(0, 4)
  while (top.length < 4) top.push([0, 0])
  const sum = top.reduce((s, x) => s + x[1], 0) || 1
  const q = top.map((x) => Math.round((x[1] / sum) * 255))
  q[0] += 255 - q.reduce((a, b) => a + b, 0)
  const id = out.p.length / 3
  out.p.push(...p); out.u.push(U.getX(k), U.getY(k)); out.n.push(...n.map((x) => Math.round(x * 32767)), 0)
  out.i.push(...top.map((x) => x[0])); out.w.push(...q)
  seen.set(key, id)
  return id
}
for (const { start, count, materialIndex } of g.groups) for (let k = start; k < start + count; k += 3) {
  const t = [k, k + 1, k + 2]
  if (t.every((i) => v.fromBufferAttribute(P, i).applyMatrix4(mesh.matrixWorld).y < FLOOR * 100)) continue
  tris[part[materialIndex]].push(...t.map(vertex))
}
mkdirSync(dir, { recursive: true })
const bytes = (a) => Buffer.from(a.buffer)
writeFileSync(join(dir, 'human.bin'), Buffer.concat([
  new Uint32Array([out.p.length / 3, ...tris.map((t) => t.length)]), new Float32Array(out.p), new Float32Array(out.u), new Int16Array(out.n),
  new Uint8Array(out.i), new Uint8Array(out.w), new Uint16Array(tris.flat()),
].map(bytes)))
writeFileSync(`lib/human${name ? `-${name}` : ''}.json`, JSON.stringify(joints.map((j) => ({ ...j, at: j.at.toArray().map((x) => +x.toFixed(4)) }))) + '\n')
console.log(out.p.length / 3, 'vertices', tris.map((t) => t.length / 3), 'triangles', joints.length, 'joints')

/* ---------- textures ---------- */
const find = (kind) => sources.find((f) => f.endsWith(`_${kind}.tga`))
const tga = (kind) => {
  const b = readFileSync(join(src, find(kind))), width = b.readUInt16LE(12), height = b.readUInt16LE(14), channels = b[16] / 8
  const px = Buffer.from(b.subarray(18 + b[0], 18 + b[0] + width * height * channels))
  for (let i = 0; i < px.length; i += channels) [px[i], px[i + 2]] = [px[i + 2], px[i]]
  const im = sharp(px, { raw: { width, height, channels } })
  return b[17] & 32 ? im : im.flip()
}
const save = async (from, to, size, quality) => console.log(to, Math.round((await tga(from).resize(name ? size / 2 : size).webp({ quality, alphaQuality: 90 }).toFile(join(dir, `${to}.webp`))).size / 1024), 'KB')
await Promise.all([
  save('body_color', 'body', 2048, 82), save('head_color', 'head', 2048, 84), find('opacity_color') && save('opacity_color', 'hair', 1024, 85),
  save('body_normal', 'body-normal', 1024, 88), save('head_normal', 'head-normal', 1024, 90),
  save('body_specular', 'body-gloss', 512, 80), save('head_specular', 'head-gloss', 1024, 80),
])
