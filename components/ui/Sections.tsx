'use client'
import { animate } from 'motion/react'
import Link from 'next/link'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  clips, devices, pendingLabel, privacyPoints, results, sections, sensorType, site,
} from '@/lib/content'
import { useStore } from '@/lib/store'
import { Magnetic } from './Magnetic'
import { Words } from './Words'
import { useStill } from './useStill'

const Pending = ({ label, value }: { label: string; value: string | null }) => (
  <p className="t-small mt-6 flex text-muted flex-wrap items-center justify-center gap-2 wide:justify-start">
    {label}{value ? <strong className="text-ink">{value}</strong> : <span className="pending">{pendingLabel}</span>}
  </p>
)

function Devices() {
  const device = useStore((s) => s.device)
  const playing = useStore((s) => s.tour && s.entered && s.section === 1)
  const still = useStill()
  const next = () => useStore.setState({ device: devices[(devices.findIndex((d) => d.id === device) + 1) % devices.length].id })
  return (
    <div role="group" aria-label="Choose a device" className="mt-6 flex justify-center gap-1.5 sm:gap-2 wide:justify-start">
      {devices.map((d) => (
        <button key={d.id} className="btn relative shrink-0 overflow-hidden !px-2.5 !text-[0.8125rem] sm:!px-3 sm:!text-[0.9375rem] xl:!px-[1.2rem] short:!px-2.5 short:!text-[0.8125rem]" aria-pressed={d.id === device} onClick={() => useStore.setState({ device: d.id, tour: false })}>
          {playing && !still && d.id === device && <span aria-hidden className="view-timer" onAnimationEnd={next} />}
          {d.name ?? d.fallback}
        </button>
      ))}
    </div>
  )
}

function Grip() {
  const on = useStore((s) => s.gripping)
  const set = (gripping: boolean) => useStore.setState({ gripping })
  return (
    <>
      <button
        data-hold
        className={`btn mt-6 min-w-44 ${on ? 'btn-solid' : ''}`}
        style={{ touchAction: 'none' }}
        onPointerDown={() => set(true)}
        onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); set(true) } }}
        onKeyUp={() => set(false)}
        onBlur={() => set(false)}
        onContextMenu={(e) => e.preventDefault()}
      >
        {on ? 'Feeling the grip' : 'Press and hold'}
      </button>
      <Pending label="Sensor type" value={sensorType} />
    </>
  )
}

function Review() {
  const { clip, verdicts, judge, restartClips } = useStore()
  const done = clip >= clips.length
  const right = verdicts.filter((v, i) => (v === 'accept') === !clips[i].reason).length
  const prev = clip > 0 ? clips[clip - 1] : null
  const agreed = prev && (verdicts[clip - 1] === 'accept') === !prev.reason
  return (
    <>
      <div className="mt-6 flex flex-wrap justify-center gap-2 wide:justify-start">
        {done
          ? <button className="btn btn-solid" onClick={restartClips}>Review again</button>
          : <>
              <button className="btn btn-solid" onClick={() => judge('accept')}>Accept</button>
              <button className="btn" onClick={() => judge('reject')}>Reject</button>
            </>}
      </div>
      <p aria-live="polite" className="t-body mt-4 min-h-[3em]">
        {prev && <><strong>{agreed ? 'Same call. ' : 'QA disagrees. '}</strong>{prev.reason ? `Rejected: ${prev.reason.toLowerCase()}.` : 'Accepted: hand and cup are clear.'}</>}
        {done ? ` You matched QA on ${right} of ${clips.length}.` : !prev && `Clip 1 of ${clips.length}`}
      </p>
    </>
  )
}

function Compare() {
  // The store keeps the person's share; the slider runs from person to robot.
  const robot = useStore((s) => 1 - s.wipe)
  return (
    <>
      <div className="mt-5 w-full max-w-sm">
        <input
          className="wipe" type="range" min={0} max={1} step={0.01} value={robot}
          aria-label="Compare person and robot" aria-valuetext={`${Math.round(robot * 100)}% robot`}
          onChange={(e) => useStore.setState({ wipe: 1 - +e.target.value })}
        />
        <div className="t-small flex justify-between" aria-hidden><span>Person</span><span>Robot</span></div>
      </div>
    </>
  )
}

function Count({ to, suffix = '', show }: { to: number; suffix?: string; show: boolean }) {
  const [n, setN] = useState(0)
  const still = useStill()
  useEffect(() => {
    if (!show) return
    if (still) { setN(to); return }
    const a = animate(0, to, { duration: 1.8, ease: [0.22, 1, 0.36, 1], onUpdate: (v) => setN(Math.round(v)) })
    return () => a.stop()
  }, [show, to, still])
  return <>{n.toLocaleString('en')}{suffix}</>
}

function Results({ show }: { show: boolean }) {
  return (
    <dl className="mt-7 grid w-full gap-5 sm:mt-10 sm:grid-cols-3 sm:gap-6">
      {results.map((r, i) => (
        <div key={r.label} className="flex flex-col-reverse items-center gap-1 transition sm:gap-3 duration-700" style={{ opacity: show ? 1 : 0, transform: show ? 'none' : 'translateY(24px)', transitionDelay: show ? `${0.5 + i * 0.15}s` : '0s' }}>
          <dt className="t-body">{r.label}</dt>
          <dd className="grid h-14 place-items-center sm:h-16 text-5xl font-medium tracking-tight tabular-nums lg:text-6xl">
            {r.value === null ? <span className="pending tracking-normal">{pendingLabel}</span> : <Count to={r.value} suffix={r.suffix} show={show} />}
          </dd>
        </div>
      ))}
    </dl>
  )
}

const out = { target: '_blank', rel: 'noreferrer' }

function Contact() {
  return (
    <>
      <div className="mt-7 flex flex-wrap justify-center gap-2">
        {site.email && <Magnetic><a className="btn btn-solid" href={`mailto:${site.email}`}>Meet the team</a></Magnetic>}
        <Magnetic><a className="btn" href={site.whatsapp} {...out}>WhatsApp</a></Magnetic>
      </div>
      {site.email && <p className="t-body mt-5"><a className="underline-offset-4 hover:underline" href={`mailto:${site.email}`}>{site.email}</a></p>}
      <p className="t-small mt-5 text-muted">
        Run a business? <a className="text-ink underline underline-offset-4" href={site.partner} {...out}>Become a partner</a>
      </p>
    </>
  )
}

function Footer() {
  const link = 'py-2 underline-offset-4 hover:underline sm:py-3'
  return (
    <footer className="t-small absolute inset-x-0 bottom-0 flex flex-wrap items-center justify-between gap-x-6 px-5 pb-4 text-muted bar:bottom-16 bar:justify-center sm:px-8">
      <div className="flex gap-5 sm:gap-6">
        <Link className={link} href="/privacy">Privacy</Link>
        <Link className={link} href="/terms">Terms</Link>
      </div>
      <div className="flex gap-5 sm:gap-6">
        {site.social.map((s) => <a key={s.label} className={link} href={s.href} {...out}>{s.label}</a>)}
      </div>
      <a className={link} href={site.link.href} {...out}>{site.link.label}</a>
    </footer>
  )
}

export function Sections() {
  const active = useStore((s) => s.section)
  const entered = useStore((s) => s.entered)
  return (
    <main className="pointer-events-none absolute inset-0 z-20">
      {sections.map((s, i) => {
        const show = entered && i === active
        const centred = i === 5 || i === 7
        const extra: Record<number, ReactNode> = {
          1: <Devices />, 2: <Grip />, 3: <Review />, 4: <Compare />, 5: <Results show={show} />,
          6: <ul className="t-body mx-auto mt-5 w-fit space-y-2 text-left wide:mx-0">{privacyPoints.map((p) => <li key={p} className="flex items-center gap-3"><span className="size-1.5 shrink-0 rounded-full bg-go" aria-hidden />{p}</li>)}</ul>,
          7: <Contact />,
        }
        const Title = i ? 'h2' : 'h1'
        return (
          <section
            key={s.id}
            aria-label={s.nav}
            inert={!show}
            data-copy={i}
            className={`absolute inset-0 flex px-5 sm:px-8 ${centred ? 'items-center justify-center text-center bar:pb-20' : i ? 'items-end justify-center pb-8 text-center bar:pb-20 wide:items-center wide:justify-start wide:pb-0 wide:text-left' : 'items-end justify-center pb-10 text-center bar:pb-24 wide:justify-start wide:pb-[min(200px,40vh)] wide:text-left'}`}
            // Opacity and position follow the scroll; useNavigation writes them.
            style={{ opacity: 0 }}
          >
            <div className={`${i === 7 ? 'panel w-full max-w-[21rem] rounded-3xl px-5 py-8 sm:w-auto sm:py-10 sm:max-w-none sm:px-14' : i === 5 ? 'w-full max-w-4xl short:px-12' : 'clear max-w-[min(30rem,100%)] wide:max-w-[min(30rem,36vw)]'} ${show ? 'pointer-events-auto' : ''}`}>
              <Title className="t-title"><Words text={s.title} show={show} delay={0.05} /></Title>
              {s.body && <p className="t-body mt-4 text-muted"><Words text={s.body} show={show} delay={0.2} /></p>}
              {extra[i]}
            </div>
            {i === 7 && <div className={show ? 'pointer-events-auto' : ''}><Footer /></div>}
          </section>
        )
      })}
    </main>
  )
}
