import { homeMetadata } from '@/components/Document'
import { Home } from '@/components/Home'

export const metadata = homeMetadata('zh')
export default function Page() {
  return <Home lang="zh" />
}
