import { homeMetadata } from '@/components/Document'
import { Home } from '@/components/Home'

export const metadata = homeMetadata('en')
export default function Page() {
  return <Home lang="en" />
}
