/** Every word and every pending value on the site. `null` is shown as "Awaiting data". */
export const site = {
  brand: 'Gerak Yuk',
  title: 'Robots learn from how we move.',
  description: 'Human motion data for robotics: video, touch, annotation QA and humanoid playback.',
  // Contact details as published on partner.gerakyuk.com.
  email: 'team@gerakyuk.com' as string | null,
  whatsapp: 'https://wa.me/6281281880000',
  partner: 'https://partner.gerakyuk.com/',
  social: [
    { label: 'Instagram', href: 'https://www.instagram.com/heygerakyuk/' },
    { label: 'X', href: 'https://x.com/heygerakyuk' },
    { label: 'Threads', href: 'https://www.threads.com/@heygerakyuk' },
  ],
  link: { label: 'gerakyuk.com', href: 'https://gerakyuk.com' },
}

export const pendingLabel = 'Awaiting data'

export const sections = [
  { id: 'hero', nav: 'Home', title: 'Robots learn from how we move.', body: '' },
  { id: 'collection', nav: 'Data collection', title: 'One task. Every angle.', body: 'A phone on a chest strap films the hands at work. Pick a device to change the view.' },
  { id: 'tactile', nav: 'Tactile sensing', title: 'Cameras see the cup. Touch knows the grip.', body: 'Pressure across the palm and fingers, recorded with the movement.' },
  { id: 'qa', nav: 'Annotation QA', title: 'Not every take makes it.', body: 'Hands and objects are labelled, then every clip is checked. Your turn: keep it or reject it?' },
  { id: 'humanoid', nav: 'Jarvis & humanoid', title: 'Same move. New body.', body: 'The humanoid repeats the hand movement from the opening. Drag to compare.' },
  { id: 'results', nav: 'Results', title: 'What we have recorded', body: '' },
  { id: 'privacy', nav: 'Privacy & consent', title: 'Real people. Real consent.', body: '' },
  { id: 'contact', nav: 'Contact', title: 'Let’s move together.', body: 'Tell us what your robot needs to learn.' },
] as const

export type DeviceId = 'chest' | 'second' | 'third'
export const devices: { id: DeviceId; name: string | null; fallback: string }[] = [
  { id: 'chest', name: 'Chest-strap phone', fallback: '' },
  { id: 'second', name: null, fallback: 'Device 2' },
  { id: 'third', name: null, fallback: 'Device 3' },
]

/** Pending from the team: sensor type (dummy for now). */
// DUMMY: placeholder until the team confirms the real sensor. Replace before launch.
export const sensorType: string | null = 'Capacitive pressure array'

// DUMMY: invented numbers for layout only. Replace with real figures before launch.
export const results: { label: string; value: number | null; suffix?: string }[] = [
  { label: 'Hours recorded', value: 1200, suffix: '+' },
  { label: 'Contributors', value: 150, suffix: '+' },
  { label: 'QA pass rate', value: 92, suffix: '%' },
]

export type ClipKind = 'good' | 'dark' | 'cut' | 'covered' | 'nohand'
/** `reason: null` means the clip should be accepted. */
export const clips: { kind: ClipKind; reason: string | null }[] = [
  { kind: 'good', reason: null },
  { kind: 'dark', reason: 'Too dark' },
  { kind: 'cut', reason: 'Hand cut off' },
  { kind: 'covered', reason: 'Camera covered' },
  { kind: 'nohand', reason: 'Hand not visible' },
]

export const privacyPoints = [
  'Contributors are 18 or older',
  'Other people’s faces are masked',
  'Videos can be downloaded and deleted',
]
