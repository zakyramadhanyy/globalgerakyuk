import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { Experience } from './Experience'
import { devices, type DeviceId, type Lang } from '@/lib/content'

export function Home({ lang }: { lang: Lang }) {
  // The DV team's video when it is there, the rendered loop until then.
  const media = Object.fromEntries(devices.map((id) => [
    id, existsSync(join(process.cwd(), 'public', 'media', `${id}.mp4`)) ? `/media/${id}.mp4` : `/clips/${id}.mp4`,
  ])) as Record<DeviceId, string>
  return <Experience lang={lang} media={media} />
}
