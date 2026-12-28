import Link from 'next/link'
import type { ReactNode } from 'react'
import { Logo } from './Logo'

export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="min-h-svh bg-bg px-6 py-8 sm:px-12">
      <Logo className="mb-8 h-9 w-auto" />
      <Link href="/" className="btn">Back to home</Link>
      <article className="mt-20 max-w-2xl">
        <h1 className="t-title">{title}</h1>
        <div className="t-body mt-6 space-y-4">{children}</div>
      </article>
    </main>
  )
}
