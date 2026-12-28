import type { Metadata } from 'next'
import { LegalPage } from '@/components/ui/LegalPage'
import { privacyPoints } from '@/lib/content'

export const metadata: Metadata = { title: 'Privacy' }
export default function Privacy() {
  return (
    <LegalPage title="Privacy">
      <ul className="list-disc space-y-2 pl-5">{privacyPoints.map((p) => <li key={p}>{p}</li>)}</ul>
      <p className="pending">Full policy text: awaiting the team</p>
    </LegalPage>
  )
}
