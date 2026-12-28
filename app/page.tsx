import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { Experience } from '@/components/Experience'
import { devices, type DeviceId } from '@/lib/content'

export default function Page() {
  // The DV team's video when it is there, the rendered loop until then.
  const media = Object.fromEntries(devices.map(({ id }) => [
    id, existsSync(join(process.cwd(), 'public', 'media', `${id}.mp4`)) ? `/media/${id}.mp4` : `/clips/${id}.mp4`,
  ])) as Record<DeviceId, string>
  return <Experience media={media} />
}
