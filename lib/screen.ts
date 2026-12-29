import { clips, type Copy } from './content'
import labels from './clips.json'
import type { Verdict } from './store'

/** The review screen, drawn at 16:10. */
export const SW = 1600
export const SH = 1000
const VIEW = 806, TOP = 92 // clip area height, and how much of the 16:10 still is cropped above it
const GREEN = '#3ddc62', RED = '#ff5144', INK = '#07100b', TEXT = '#eef5ef'

type Ctx = CanvasRenderingContext2D
type Label = { cup: number[] | null; hand: number[] | null; points: number[][] | null; hidden: number[] }
const CHAINS = [0, 1, 2, 3, 4].map((f) => [0, 1, 2, 3, 4].map((j) => (j ? f * 4 + j : 0)))
const px = ([x, y]: number[]) => [x * SW, y * SH - TOP]

function tag(c: Ctx, font: string, text: string, box: number[], color: string) {
  const [x0, y0] = px(box), [x1, y1] = px(box.slice(2))
  const l = Math.max(5, x0 - 14), t = Math.max(5, y0 - 14), r = Math.min(SW - 5, x1 + 14), b = Math.min(VIEW - 5, y1 + 14)
  c.strokeStyle = c.fillStyle = color
  c.lineWidth = 5
  c.beginPath(); c.roundRect(l, t, r - l, b - t, 10); c.stroke()
  c.font = `600 34px ${font}`
  const w = c.measureText(text).width + 32
  c.beginPath(); c.roundRect(l - 2.5, t - 52, w, 46, 10); c.fill()
  c.fillStyle = INK
  c.fillText(text, l + 13, t - 17)
}

/** Boxes and finger points. Points behind the cup are drawn hollow. */
function overlay(c: Ctx, font: string, l: Label, alpha: number, words: Copy) {
  c.save()
  c.globalAlpha = alpha
  if (l.points) {
    const hidden = new Set(l.hidden)
    c.lineWidth = 5
    c.lineCap = 'round'
    for (const ch of CHAINS) for (let j = 1; j < 5; j++) {
      const a = px(l.points[ch[j - 1]]), b = px(l.points[ch[j]])
      const away = hidden.has(ch[j]) || hidden.has(ch[j - 1])
      c.strokeStyle = away ? 'rgba(61,220,98,.6)' : GREEN
      c.setLineDash(away ? [4, 13] : [])
      c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke()
    }
    c.setLineDash([])
    l.points.forEach((p, i) => {
      const [x, y] = px(p)
      c.beginPath(); c.arc(x, y, 9, 0, 7)
      c.fillStyle = hidden.has(i) ? INK : '#fff'
      c.fill()
      c.strokeStyle = GREEN
      c.lineWidth = 4
      c.stroke()
    })
  }
  if (l.cup) tag(c, font, words.screen.cup, l.cup, '#ffffff')
  if (l.hand) tag(c, font, words.screen.hand, l.hand, GREEN)
  c.restore()
}

function mark(c: Ctx, x: number, y: number, r: number, v: Verdict) {
  c.fillStyle = v === 'accept' ? GREEN : RED
  c.beginPath(); c.arc(x, y, r, 0, 7); c.fill()
  c.strokeStyle = INK
  c.lineWidth = r * 0.2
  c.lineCap = c.lineJoin = 'round'
  c.beginPath()
  if (v === 'accept') { c.moveTo(x - r * 0.42, y + r * 0.04); c.lineTo(x - r * 0.1, y + r * 0.36); c.lineTo(x + r * 0.44, y - r * 0.32) }
  else { const k = r * 0.34; c.moveTo(x - k, y - k); c.lineTo(x + k, y + k); c.moveTo(x + k, y - k); c.lineTo(x - k, y + k) }
  c.stroke()
}

function thumb(c: Ctx, img: CanvasImageSource, x: number, y: number, w: number, h: number, ring: string | null, alpha = 1) {
  c.save()
  c.beginPath(); c.roundRect(x, y, w, h, 12); c.clip()
  c.globalAlpha = alpha
  c.drawImage(img, x, y - (w * 0.625 - h) / 2, w, w * 0.625)
  c.restore()
  if (!ring) return
  c.strokeStyle = ring
  c.lineWidth = 6
  c.beginPath(); c.roundRect(x, y, w, h, 12); c.stroke()
}

/** One page of the review: a labelled clip, or the finished set. */
function page(c: Ctx, font: string, imgs: CanvasImageSource[], i: number, verdicts: Verdict[], alpha: number, words: Copy) {
  if (i < clips.length) {
    c.drawImage(imgs[i], 0, -TOP, SW, SH)
    overlay(c, font, labels[clips[i].kind] as Label, alpha, words)
    return
  }
  c.fillStyle = '#0c1a12'
  c.fillRect(0, 0, SW, VIEW)
  const w = 470, h = 294
  clips.forEach((_, n) => {
    const row = n < 3 ? 0 : 1
    const x = row ? SW / 2 - w - 18 + (n - 3) * (w + 36) : SW / 2 - w * 1.5 - 36 + n * (w + 36)
    const y = 90 + row * (h + 40), v = verdicts[n]
    thumb(c, imgs[n], x, y, w, h, v === 'accept' ? GREEN : RED)
    if (v) mark(c, x + w - 44, y + 44, 28, v)
  })
}

/**
 * `t` runs 0..1 while `from` slides away and `at` arrives; accepted clips leave right, rejected left.
 * `alpha` fades the labels in once the clip has landed.
 */
export function drawScreen(c: Ctx, font: string, imgs: CanvasImageSource[], at: number, verdicts: Verdict[], from: number | null, t: number, alpha: number, words: Copy) {
  c.fillStyle = INK
  c.fillRect(0, 0, SW, SH)
  c.save()
  c.beginPath(); c.rect(0, 0, SW, VIEW); c.clip()
  if (from !== null && t < 1) {
    const back = at < from
    const v = back ? null : verdicts[from]
    const dir = v === 'accept' ? 1 : -1
    const e = 1 - (1 - t) ** 3
    c.save(); c.translate(-dir * SW * (1 - e), 0); page(c, font, imgs, at, verdicts, 0, words); c.restore()
    c.save(); c.translate(dir * SW * e, 0); page(c, font, imgs, from, verdicts, 1, words)
    if (v) {
      c.fillStyle = v === 'accept' ? 'rgba(29,120,52,.45)' : 'rgba(150,28,20,.45)'
      c.fillRect(0, 0, SW, VIEW)
      mark(c, SW / 2, VIEW / 2, 110, v)
    }
    c.restore()
  } else page(c, font, imgs, at, verdicts, alpha, words)
  c.restore()

  // Queue
  const w = 212, h = 132, gap = 24, y = VIEW + (SH - VIEW - h) / 2
  c.fillStyle = TEXT
  c.font = `500 44px ${font}`
  c.fillText(at < clips.length ? words.clipOf(at + 1, clips.length) : words.screen.done, 44, y + h / 2 + 15)
  clips.forEach((_, i) => {
    const x = SW - 44 - (clips.length - i) * (w + gap) + gap
    const v = verdicts[i]
    thumb(c, imgs[i], x, y, w, h, i === at ? TEXT : v ? (v === 'accept' ? GREEN : RED) : null, i === at ? 1 : v ? 0.75 : 0.45)
    if (v) mark(c, x + w - 26, y + 26, 18, v)
  })
}
