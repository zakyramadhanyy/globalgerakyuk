/** Every word and every pending value on the site, in each language. `null` is shown as "Awaiting data". */
export const langs = ['en', 'zh'] as const
export type Lang = (typeof langs)[number]
export const htmlLang: Record<Lang, string> = { en: 'en', zh: 'zh-CN' }
/** English lives at the root, Mandarin under /zh. */
export const path = (lang: Lang, page: '' | 'privacy' | 'terms' = '') => `${lang === 'en' ? '' : `/${lang}`}/${page}`.replace(/(.)\/$/, '$1')

export const site = {
  brand: 'Gerak Yuk',
  // Email and WhatsApp as given by the team on 2026-12-30.
  email: 'inquiry@thedataverge.com' as string | null,
  whatsapp: 'https://wa.me/62811859575',
  partner: 'https://partner.gerakyuk.com/',
  social: [
    { label: 'Instagram', href: 'https://www.instagram.com/heygerakyuk/' },
    { label: 'X', href: 'https://x.com/heygerakyuk' },
    { label: 'Threads', href: 'https://www.threads.com/@heygerakyuk' },
  ],
  link: { label: 'gerakyuk.com', href: 'https://gerakyuk.com' },
}

export const sections = ['hero', 'collection', 'tactile', 'qa', 'humanoid', 'results', 'privacy', 'contact'] as const
export type SectionId = (typeof sections)[number]

export type DeviceId = 'chest' | 'second' | 'third'
export const devices: DeviceId[] = ['chest', 'second', 'third']

// DUMMY: invented numbers for layout only. Replace with real figures before launch.
export const results: { id: 'hours' | 'people' | 'pass'; value: number | null; suffix?: string }[] = [
  { id: 'hours', value: 1200, suffix: '+' },
  { id: 'people', value: 150, suffix: '+' },
  { id: 'pass', value: 92, suffix: '%' },
]

export type ClipKind = 'good' | 'dark' | 'cut' | 'covered' | 'nohand'
/** Only the first clip should be accepted. */
export const clips: { kind: ClipKind; ok: boolean }[] = [
  { kind: 'good', ok: true },
  { kind: 'dark', ok: false },
  { kind: 'cut', ok: false },
  { kind: 'covered', ok: false },
  { kind: 'nohand', ok: false },
]

const en = {
  title: 'Robots learn from how we move.',
  description: 'Human motion data for robotics: video, touch, annotation QA and humanoid playback.',
  pending: 'Awaiting data',
  sections: {
    hero: { nav: 'Home', title: 'Robots learn from how we move.', body: '' },
    collection: { nav: 'Data collection', title: 'One task. Every angle.', body: 'A phone on a chest strap films the hands at work. Pick a device to change the view.' },
    tactile: { nav: 'Tactile sensing', title: 'Cameras see the cup. Touch knows the grip.', body: 'Pressure across the palm and fingers, recorded with the movement.' },
    qa: { nav: 'Annotation QA', title: 'Not every take makes it.', body: 'Hands and objects are labelled, then every clip is checked. Your turn: keep it or reject it?' },
    humanoid: { nav: 'Jarvis & humanoid', title: 'Same move. New body.', body: 'The humanoid repeats the hand movement from the opening. Drag to compare.' },
    results: { nav: 'Results', title: 'What we have recorded', body: '' },
    privacy: { nav: 'Privacy & consent', title: 'Real people. Real consent.', body: '' },
    contact: { nav: 'Contact', title: 'Let’s move together.', body: 'Tell us what your robot needs to learn.' },
  } as Record<SectionId, { nav: string; title: string; body: string }>,
  chooseDevice: 'Choose a device',
  devices: { chest: 'Chest-strap phone', second: 'Device 2', third: 'Device 3' } as Record<DeviceId, string>,
  hold: 'Press and hold',
  holding: 'Feeling the grip',
  sensorLabel: 'Sensor type',
  // DUMMY: placeholder until the team confirms the real sensor. Replace before launch.
  sensorType: 'Capacitive pressure array' as string | null,
  accept: 'Accept',
  reject: 'Reject',
  again: 'Review again',
  agree: 'Same call. ',
  disagree: 'QA disagrees. ',
  verdict: {
    good: 'Accepted: hand and cup are clear.',
    dark: 'Rejected: too dark.',
    cut: 'Rejected: hand cut off.',
    covered: 'Rejected: camera covered.',
    nohand: 'Rejected: hand not visible.',
  } as Record<ClipKind, string>,
  clipOf: (n: number, total: number) => `Clip ${n} of ${total}`,
  score: (n: number, total: number) => ` You matched QA on ${n} of ${total}.`,
  screen: { cup: 'Cup', hand: 'Hand', done: 'Review done' },
  compare: 'Compare person and robot',
  robotShare: (n: number) => `${n}% robot`,
  person: 'Person',
  robot: 'Robot',
  results: { hours: 'Hours recorded', people: 'Contributors', pass: 'QA pass rate' },
  privacyPoints: ['Contributors are 18 or older', 'Other people’s faces are masked', 'Videos can be downloaded and deleted'],
  contact: 'Contact',
  meet: 'Email us',
  business: 'Run a business? ',
  partner: 'Become a partner',
  privacy: 'Privacy',
  terms: 'Terms',
  privacyPending: 'Full policy text: awaiting the team',
  termsPending: 'Terms text: awaiting the team',
  backHome: 'Back to home',
  backToStart: 'back to start',
  sectionsNav: 'Sections',
  previous: 'Previous section',
  next: 'Next section',
  scrollCue: 'Scroll to explore',
  swipeCue: 'Swipe up to explore',
  upNext: (name: string) => `Next: ${name}`,
  sound: 'Background sound',
  toDark: 'Switch to dark mode',
  toLight: 'Switch to light mode',
  loading: 'Loading experience',
  enter: 'Enter experience',
}
export type Copy = typeof en

const zh: Copy = {
  title: '机器人，从人的动作中学习。',
  description: '面向机器人的人体动作数据：视频、触觉、标注质检与人形机器人动作重现。',
  pending: '等待数据',
  sections: {
    hero: { nav: '首页', title: '机器人，从人的动作中学习。', body: '' },
    collection: { nav: '数据采集', title: '同一任务，多个视角。', body: '固定在胸带上的手机，记录双手的操作过程。选择设备，即可切换视角。' },
    tactile: { nav: '触觉感知', title: '镜头看见杯子，触觉感知抓握。', body: '记录动作的同时，采集手掌与手指的压力。' },
    qa: { nav: '标注质检', title: '并非每段素材都能过关。', body: '先标注手部和物体，再逐段检查。现在由你判断：通过还是拒绝？' },
    humanoid: { nav: 'Jarvis 与人形机器人', title: '同样的动作，全新的身体。', body: '人形机器人重现开场的手部动作。拖动滑块，对比两者。' },
    results: { nav: '采集成果', title: '我们的采集成果', body: '' },
    privacy: { nav: '隐私与知情同意', title: '真实的人，真正的同意。', body: '' },
    contact: { nav: '联系我们', title: '一起动起来。', body: '告诉我们，你的机器人需要学习什么。' },
  },
  chooseDevice: '选择设备',
  devices: { chest: '胸带手机', second: '设备 2', third: '设备 3' },
  hold: '按住不放',
  holding: '正在感知抓握',
  sensorLabel: '传感器类型',
  sensorType: '电容式压力阵列', // DUMMY, as above.
  accept: '通过',
  reject: '拒绝',
  again: '重新检查',
  agree: '判断一致。',
  disagree: '质检结果不同。',
  verdict: {
    good: '已通过：手和杯子清晰可见。',
    dark: '已拒绝：画面太暗。',
    cut: '已拒绝：手部被裁切。',
    covered: '已拒绝：镜头被遮挡。',
    nohand: '已拒绝：看不到手。',
  },
  clipOf: (n, total) => `第 ${n} 段，共 ${total} 段`,
  score: (n, total) => `共 ${total} 段，你与质检一致 ${n} 段。`,
  screen: { cup: '杯子', hand: '手', done: '检查完成' },
  compare: '对比真人与机器人',
  robotShare: (n) => `机器人 ${n}%`,
  person: '真人',
  robot: '机器人',
  results: { hours: '采集小时数', people: '参与者', pass: '质检通过率' },
  privacyPoints: ['参与者均年满 18 周岁', '他人面部均经过遮挡处理', '视频可下载，也可删除'],
  contact: '联系我们',
  meet: '联系团队',
  business: '经营企业？',
  partner: '成为合作伙伴',
  privacy: '隐私',
  terms: '条款',
  privacyPending: '完整隐私政策：等待团队提供',
  termsPending: '条款内容：等待团队提供',
  backHome: '返回首页',
  backToStart: '返回开头',
  sectionsNav: '页面版块',
  previous: '上一版块',
  next: '下一版块',
  scrollCue: '向下滚动，开始探索',
  swipeCue: '向上滑动，开始探索',
  upNext: (name) => `下一节：${name}`,
  sound: '背景声音',
  toDark: '切换到深色模式',
  toLight: '切换到浅色模式',
  loading: '正在加载',
  enter: '进入体验',
}

export const copy: Record<Lang, Copy> = { en, zh }
