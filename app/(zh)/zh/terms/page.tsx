import { LegalPage, legalMetadata } from '@/components/ui/LegalPage'

export const metadata = legalMetadata('zh', 'terms')
export default function Page() {
  return <LegalPage lang="zh" page="terms" />
}
