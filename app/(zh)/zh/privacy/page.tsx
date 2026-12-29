import { LegalPage, legalMetadata } from '@/components/ui/LegalPage'

export const metadata = legalMetadata('zh', 'privacy')
export default function Page() {
  return <LegalPage lang="zh" page="privacy" />
}
