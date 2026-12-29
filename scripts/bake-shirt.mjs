// Makes the plain shirt of the data collection scene from the striped one: `node scripts/bake-shirt.mjs`.
import sharp from 'sharp'

const { data, info } = await sharp('public/human/body.webp').removeAlpha().raw().toBuffer({ resolveWithObject: true })
const S = info.width, k = S / 1932
// Shirt areas of the texture: the trunk, then both sleeves with their cuffs.
const boxes = [[626, 44, 1306, 1662], [0, 838, 600, 1206], [1334, 838, 1932, 1206]].map((b) => b.map((x) => x * k))
const cloth = new Uint8Array(S * S)
let lum = new Float32Array(S * S)
for (let i = 0; i < S * S; i++) {
  const x = i % S, y = (i / S) | 0, [r, g, b] = data.subarray(i * 3, i * 3 + 3), l = r * 0.3 + g * 0.59 + b * 0.11
  const box = boxes.findIndex(([a, c, d, e]) => x >= a && x < d && y >= c && y < e)
  // The sleeve areas also hold some skin, which is lighter and warmer than any stripe.
  if (box === 0 || (box > 0 && (l < 106 || r - b < 36))) { cloth[i] = 1; lum[i] = l }
}
const pass = (src, R, step, pick, start) => {
  const out = new Float32Array(S * S)
  for (let i = 0; i < S * S; i++) if (cloth[i]) {
    let v = start
    for (let d = -R; d <= R; d++) { const j = i + d * step; if (cloth[j]) v = pick(v, src[j]) }
    out[i] = v
  }
  return out
}
const mean = (src, R, step) => {
  const out = new Float32Array(S * S)
  for (let i = 0; i < S * S; i++) if (cloth[i]) { let s = 0, n = 0; for (let d = -R; d <= R; d++) { const j = i + d * step; if (cloth[j]) { s += src[j]; n++ } } out[i] = s / n }
  return out
}
// Closing removes anything dark and thin, which is every stripe but not the shading.
for (const step of [1, S]) lum = pass(lum, 9, step, Math.max, 0)
for (const step of [1, S]) lum = pass(lum, 9, step, Math.min, 255)
for (const step of [1, S, 1, S]) lum = mean(lum, 7, step)
const dark = [176, 182, 177], light = [222, 224, 219]
for (let i = 0; i < S * S; i++) if (cloth[i]) {
  const t = Math.min(1, Math.max(0, (lum[i] - 60) / 140)), weave = ((i % S) + ((i / S) | 0)) % 4 < 2 ? 1.5 : -1.5
  for (let c = 0; c < 3; c++) data[i * 3 + c] = dark[c] + (light[c] - dark[c]) * t + weave
}
const out = await sharp(data, { raw: info }).webp({ quality: 80, effort: 6 }).toFile('public/human/body-plain.webp')
console.log('body-plain', Math.round(out.size / 1024), 'KB')
