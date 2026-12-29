import { LegalPage, legalMetadata } from '@/components/ui/LegalPage'

export const metadata = legalMetadata('en', 'privacy')
export default function Page() {
  return <LegalPage lang="en" page="privacy" />
}
