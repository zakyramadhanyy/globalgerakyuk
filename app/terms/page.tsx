import type { Metadata } from 'next'
import { LegalPage } from '@/components/ui/LegalPage'

export const metadata: Metadata = { title: 'Terms' }
export default function Terms() {
  return <LegalPage title="Terms"><p className="pending">Terms text: awaiting the team</p></LegalPage>
}
