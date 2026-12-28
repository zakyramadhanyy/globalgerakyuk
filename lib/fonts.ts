import { existsSync } from 'node:fs'
import { join } from 'node:path'

const cuts = { light: 300, regular: 400, bold: 700 }
const formats = { woff2: 'woff2', woff: 'woff', otf: 'opentype', ttf: 'truetype' }

/** @font-face rules for whichever licensed Akkurat files exist in public/fonts. */
export function akkuratFaces() {
  return Object.entries(cuts).flatMap(([cut, weight]) => {
    const ext = (Object.keys(formats) as (keyof typeof formats)[]).find((e) => existsSync(join(process.cwd(), 'public', 'fonts', `akkurat-${cut}.${e}`)))
    return ext ? [`@font-face{font-family:Akkurat;font-weight:${weight};font-display:swap;src:url(/fonts/akkurat-${cut}.${ext}) format('${formats[ext]}')}`] : []
  }).join('')
}
