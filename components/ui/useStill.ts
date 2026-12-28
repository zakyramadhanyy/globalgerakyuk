import { useSyncExternalStore } from 'react'

const query = '(prefers-reduced-motion: reduce)'
const watch = (cb: () => void) => {
  const m = matchMedia(query)
  m.addEventListener('change', cb)
  return () => m.removeEventListener('change', cb)
}

/** Reduced-motion preference that matches the server HTML on first render. */
export const useStill = () => useSyncExternalStore(watch, () => matchMedia(query).matches, () => false)
