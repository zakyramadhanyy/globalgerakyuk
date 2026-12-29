'use client'
import { useStore } from '@/lib/store'
import { useCopy } from './Language'

export function ThemeToggle({ className = '' }: { className?: string }) {
  const theme = useStore((s) => s.theme)
  const setTheme = useStore((s) => s.setTheme)
  const t = useCopy()
  const next = theme === 'dark' ? 'light' : 'dark'
  return (
    <button className={`icon-btn panel ${className}`} aria-label={next === 'dark' ? t.toDark : t.toLight} title={next === 'dark' ? t.toDark : t.toLight} onClick={() => setTheme(next)}>
      <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {next === 'dark'
          ? <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z" />
          : <><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" /></>}
      </svg>
    </button>
  )
}
