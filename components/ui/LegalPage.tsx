import type { Metadata } from 'next'
import Link from 'next/link'
import { copy, path, type Lang } from '@/lib/content'
import { alternates } from '../Document'
import { LanguageToggle } from './Language'
import { Logo } from './Logo'

type Page = 'privacy' | 'terms'
export const legalMetadata = (lang: Lang, page: Page): Metadata => ({ title: copy[lang][page], alternates: alternates(lang, page) })

export function LegalPage({ lang, page }: { lang: Lang; page: Page }) {
  const t = copy[lang]
  return (
    <main className="min-h-svh bg-bg px-6 py-8 sm:px-12">
      <div className="mb-8 flex items-center justify-between"><Logo className="h-9 w-auto" /><LanguageToggle lang={lang} page={page} /></div>
      <Link href={path(lang)} className="btn">{t.backHome}</Link>
      <article className="mt-20 max-w-2xl">
        <h1 className="t-title">{t[page]}</h1>
        <div className="t-body mt-6 space-y-4">
          {page === 'privacy' && <ul className="list-disc space-y-2 pl-5">{t.privacyPoints.map((p) => <li key={p}>{p}</li>)}</ul>}
          <p className="pending">{page === 'privacy' ? t.privacyPending : t.termsPending}</p>
        </div>
      </article>
    </main>
  )
}
