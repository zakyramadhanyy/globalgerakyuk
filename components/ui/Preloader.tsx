'use client'
import { useEffect, useRef, useState } from 'react'
import { gsap, useGSAP } from '@/lib/gsap'
import { useStore } from '@/lib/store'
import { LanguageToggle, useCopy } from './Language'
import { Logo } from './Logo'
import { Magnetic } from './Magnetic'
import { ThemeToggle } from './ThemeToggle'
import { useStill } from './useStill'

const FRAG = `precision highp float;
uniform vec2 res; uniform float t; uniform float dark;
void main() {
  float unit = min(res.x, res.y);
  vec2 p = (gl_FragCoord.xy - 0.5 * res) / unit;
  p.y -= 0.045;
  vec3 bg = mix(vec3(0.910, 0.933, 0.910), vec3(0.027, 0.063, 0.043), dark);
  vec3 lit = mix(vec3(0.985, 0.992, 0.982), vec3(0.07, 0.17, 0.11), dark);
  vec3 col = mix(bg, lit, exp(-dot(p, p) * 5.0));
  float R = 0.17, px = 1.5 / unit;
  // Contact shadow on the same surface the sphere rests on.
  vec2 s = (p - vec2(0.025, -R * 1.02)) / vec2(R * 1.15, R * 0.2);
  col *= 1.0 - mix(0.3, 0.75, dark) * exp(-dot(s, s) * 1.5);
  float d = length(p);
  if (d < R + px) {
    vec3 n = vec3(p / R, 0.0);
    n.z = sqrt(max(0.0, 1.0 - dot(n.xy, n.xy)));
    float key = max(0.0, dot(n, normalize(vec3(-0.5, 0.75, 0.55))));
    float sky = 0.5 + 0.5 * n.y;
    vec3 c = mix(vec3(0.95, 0.97, 0.95), vec3(0.45, 0.55, 0.48), dark) * (mix(0.5, 0.1, dark) + mix(0.16, 0.14, dark) * sky + 0.42 * key);
    c += pow(1.0 - n.z, 3.0) * mix(vec3(0.03, 0.07, 0.04), vec3(0.08, 0.42, 0.16), dark);
    float a = t * 0.28;
    vec3 m = vec3(n.x * cos(a) - n.z * sin(a), n.y, n.x * sin(a) + n.z * cos(a));
    float lat = asin(clamp(m.y, -1.0, 1.0)), lon = atan(m.z, m.x);
    float row = floor(lat / 0.21) + 0.5;
    float cols = max(3.0, floor(29.9 * cos(row * 0.21)));
    vec2 q = vec2(fract(lon / 6.28318 * cols) - 0.5, fract(lat / 0.21) - 0.5);
    q.x *= 6.28318 / cols * cos(row * 0.21) / 0.21;
    float wave = 0.5 + 0.5 * sin(lon * 2.0 + row * 0.9 - t * 1.4);
    float size = 0.07 + 0.2 * wave;
    vec3 ink = mix(vec3(0.059, 0.361, 0.18), vec3(0.176, 0.722, 0.294), max(wave, dark));
    c = mix(c, ink, smoothstep(size, size - 0.08, length(q)) * (0.35 + 0.65 * wave) * smoothstep(0.05, 0.4, n.z));
    col = mix(col, c, smoothstep(R + px, R - px, d));
  }
  col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.012;
  gl_FragColor = vec4(col, 1.0);
}`

function Orb() {
  const ref = useRef<HTMLCanvasElement>(null)
  const still = useStill()
  useEffect(() => {
    const canvas = ref.current!
    const gl = canvas.getContext('webgl')
    if (!gl) return
    const program = gl.createProgram()!
    for (const [type, src] of [[gl.VERTEX_SHADER, 'attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }'], [gl.FRAGMENT_SHADER, FRAG]] as const) {
      const sh = gl.createShader(type)!
      gl.shaderSource(sh, src)
      gl.compileShader(sh)
      gl.attachShader(program, sh)
    }
    gl.linkProgram(program)
    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const at = gl.getAttribLocation(program, 'p')
    gl.enableVertexAttribArray(at)
    gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0)
    const res = gl.getUniformLocation(program, 'res'), time = gl.getUniformLocation(program, 't'), dark = gl.getUniformLocation(program, 'dark')
    let raf = 0
    let mix = document.documentElement.dataset.theme === 'dark' ? 1 : 0
    const draw = (ms: number) => {
      const k = Math.min(devicePixelRatio, 1.5)
      const w = Math.round(innerWidth * k), h = Math.round(innerHeight * k)
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
      gl.viewport(0, 0, w, h)
      gl.uniform2f(res, w, h)
      gl.uniform1f(time, still ? 3 : ms / 1000)
      const goal = useStore.getState().theme === 'dark' ? 1 : 0
      mix += (goal - mix) * (still ? 1 : 0.12)
      gl.uniform1f(dark, mix)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [still])
  return <canvas ref={ref} className="absolute inset-0 size-full" aria-hidden />
}

export function Preloader() {
  const { ready, entered } = useStore()
  const [gone, setGone] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const still = useStill()
  const t = useCopy()
  useGSAP(() => {
    if (entered) gsap.to(root.current, { opacity: 0, scale: still ? 1 : 1.25, duration: still ? 0.2 : 1.1, ease: 'power2.inOut', onComplete: () => setGone(true) })
    else if (ready) gsap.from('[data-enter]', { opacity: 0, y: 14, duration: 0.6, ease: 'power3.out' })
  }, { scope: root, dependencies: [ready, entered] })
  if (gone) return null
  return (
    <div ref={root} inert={entered} className={`absolute inset-0 z-40 overflow-hidden bg-bg ${entered ? 'pointer-events-none' : ''}`}>
      <Orb />
      <div className="absolute inset-x-0 top-0 flex items-start justify-between px-5 py-5 sm:px-8"><Logo className="h-8 w-auto sm:h-9" /><div className="flex gap-2"><LanguageToggle /><ThemeToggle /></div></div>
      <div className="absolute inset-x-0 bottom-[12vh] flex justify-center">
        {ready
          ? <div data-enter><Magnetic><button className="btn btn-solid" onClick={() => useStore.setState({ entered: true })}>{t.enter}</button></Magnetic></div>
          : <p role="status" className="t-body grid h-11 place-items-center">{t.loading}</p>}
      </div>
    </div>
  )
}
