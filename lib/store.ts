import { create } from 'zustand'
import { clips, type DeviceId, type Lang } from './content'
import { COUNT, heading, pilot } from './scroll'

export type Theme = 'light' | 'dark'
export type Verdict = 'accept' | 'reject'
type State = {
  section: number
  ready: boolean
  entered: boolean
  sound: boolean
  theme: Theme
  /** Mirrors LanguageProvider for the 3D scene. */
  lang: Lang
  device: DeviceId
  /** Views play one after another until the visitor picks one. */
  tour: boolean
  gripping: boolean
  clip: number
  verdicts: Verdict[]
  wipe: number
  setTheme: (t: Theme) => void
  go: (i: number) => void
  step: (dir: 1 | -1) => void
  judge: (v: Verdict) => void
  restartClips: () => void
}

export const useStore = create<State>((set, get) => ({
  section: 0,
  ready: false,
  entered: false,
  sound: false,
  theme: 'light',
  lang: 'en',
  device: 'chest',
  tour: true,
  gripping: false,
  clip: 0,
  verdicts: [],
  wipe: 0.5,
  setTheme: (theme) => {
    document.documentElement.dataset.theme = theme
    try { localStorage.setItem('theme', theme) } catch {}
    set({ theme })
  },
  go: (i) => {
    if (i !== heading() && i >= 0 && i < COUNT) pilot.go(i)
  },
  step: (dir) => {
    const at = heading()
    if (at + dir >= 0) get().go((at + dir) % COUNT)
  },
  judge: (v) => {
    const { clip, verdicts } = get()
    if (clip < clips.length) set({ clip: clip + 1, verdicts: [...verdicts, v] })
  },
  restartClips: () => set({ clip: 0, verdicts: [] }),
}))

export const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
