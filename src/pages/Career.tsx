import { useEffect, useState } from 'react'
import { ArrowRight, BriefcaseBusiness, Clock3, Code2, Mail, MapPin, Users, Waypoints } from 'lucide-react'
import { Link } from 'react-router-dom'
import Seo from '../components/Seo'
import { siteConfig } from '../data/siteData'
import { listOpenRoles, type CareerRole } from '../lib/careerRoles'
import { hasSupabaseConfig } from '../lib/supabase'
import './Career.css'

const careerDescription = 'Explore open roles at Marvel Softwares, meet the teams behind our software, and apply with your resume.'

function openApplicationHref() {
  const subject = 'Open application — Marvel Softwares'
  const body = [
    'Hi Marvel Softwares team,', '',
    'I would like to introduce myself for a future opening.',
    '', 'Name:', 'Current location:', 'Portfolio / GitHub / LinkedIn:', '', 'My resume is attached.',
  ].join('\n')
  return `mailto:${siteConfig.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}

const culture = [
  { icon: Code2, title: 'Own a feature', text: 'Follow a piece of work from the first sketch through development, release and feedback.' },
  { icon: Users, title: 'Work across disciplines', text: 'Work directly with designers, engineers and the people who use what we build.' },
  { icon: Waypoints, title: 'Learn together', text: 'Pair on a tricky problem, share a prototype or talk through a decision in code review.' },
]

export function CareerRoleMeta({ role }: { role: CareerRole }) {
  return (
    <div className="career-meta">
      <span><MapPin aria-hidden="true" />{role.location}</span>
      <span><BriefcaseBusiness aria-hidden="true" />{role.employment_type}</span>
      {role.experience && <span><Clock3 aria-hidden="true" />{role.experience}</span>}
    </div>
  )
}

function RoleListing({ role }: { role: CareerRole }) {
  const path = `/career/${encodeURIComponent(role.id)}`
  return (
    <article id={`role-${role.id}`} className="career-listing">
      <div className="career-listing-copy">
        <span className="career-department">{role.department}</span>
        <h3>{role.title}</h3>
        <CareerRoleMeta role={role} />
        <p className="career-listing-summary">{role.summary}</p>
      </div>
      <Link to={path} className="career-button" aria-label={`View details and apply for ${role.title}`}>
        View role &amp; apply <ArrowRight aria-hidden="true" />
      </Link>
    </article>
  )
}

export function CareerOpenings({ homepage = false }: { homepage?: boolean }) {
  const [roles, setRoles] = useState<CareerRole[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [department, setDepartment] = useState('')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    let pending = false
    async function load() {
      if (pending || document.hidden) return
      pending = true
      try {
        if (!hasSupabaseConfig) throw new Error('Missing database configuration')
        const { data, error } = await listOpenRoles(controller.signal)
        if (error) throw error
        if (!controller.signal.aborted) {
          setRoles(data)
          setStatus('ready')
        }
      } catch {
        if (!controller.signal.aborted) setStatus('error')
      } finally {
        pending = false
      }
    }

    void load()
    document.addEventListener('visibilitychange', load)
    const timer = window.setInterval(load, 60000)
    return () => {
      controller.abort()
      document.removeEventListener('visibilitychange', load)
      window.clearInterval(timer)
    }
  }, [retry])

  const departments = [...new Set(roles.map(role => role.department))].sort()
  const selected = departments.includes(department) ? department : ''
  const visible = selected ? roles.filter(role => role.department === selected) : roles

  return (
      <section id={homepage ? 'careers' : 'open-roles'} className="career-openings career-container" aria-labelledby="open-roles-heading">
        <div className="career-openings-head">
          <h2 id="open-roles-heading">{homepage ? <>Careers at <em>Marvel Softwares</em></> : <>Open <em>roles</em></>}</h2>
          {status === 'ready' && departments.length > 1 && (
            <label className="career-filter">Department
              <select value={selected} onChange={e => setDepartment(e.target.value)}>
                <option value="">All departments</option>
                {departments.map(name => <option key={name}>{name}</option>)}
              </select>
            </label>
          )}
        </div>

        {status === 'loading' && <div className="career-message" role="status">Loading openings…</div>}
        {status === 'error' && (
          <div className="career-message" role="status">
            <h3>We couldn’t load the openings.</h3>
            <p>Try again or <a className="career-text-link" href={openApplicationHref()}>email your resume</a>.</p>
            <button className="career-text-link" onClick={() => { setStatus('loading'); setRetry(n => n + 1) }}>Try again</button>
          </div>
        )}
        {status === 'ready' && (roles.length ? (
          <>
            <p className="career-count" aria-live="polite">{visible.length} {visible.length === 1 ? 'opening' : 'openings'}{selected ? ` in ${selected}` : ' across the team'}</p>
            <div className="career-list">
              {visible.map(role => <RoleListing key={role.id} role={role} />)}
            </div>
          </>
        ) : (
          <div className="career-message" role="status">
            <h3>No open roles right now</h3>
            <p>Future openings will appear here. You can also <a className="career-text-link" href={openApplicationHref()}>email an open application</a>.</p>
          </div>
        ))}
      </section>
  )
}

export default function Career() {
  return (
    <div className="career-page">
      <Seo title="Careers | Marvel Softwares" description={careerDescription} path="/career"
        keywords="Marvel Softwares careers, software jobs, engineering careers, Nagercoil" />
      <section className="career-hero" aria-labelledby="career-title">
        <div className="career-container career-hero-grid">
          <div className="career-hero-heading">
            <p className="career-kicker">Careers at Marvel Softwares</p>
            <h1 id="career-title">Build software.<br /><em>Grow with us.</em></h1>
          </div>
          <img className="career-hero-visual" src="/images/hero/career-growth.avif" alt="" width="1672" height="941" fetchPriority="high" />
          <div className="career-hero-content">
            <p className="career-lead">Join the designers and engineers building websites, business software and AI tools for the people who use them every day.</p>
            <a className="career-button" href="#open-roles">Explore open roles</a>
          </div>
        </div>
      </section>

      <CareerOpenings />

      <section className="career-culture" aria-labelledby="career-culture-title">
        <div className="career-container">
          <h2 id="career-culture-title">Life at <em>Marvel</em></h2>
          <div className="career-values">{culture.map(({ icon: Icon, title, text }) => (
            <article key={title}><Icon aria-hidden="true" /><h3>{title}</h3><p>{text}</p></article>
          ))}</div>
        </div>
      </section>

      <section className="career-invite" aria-labelledby="career-invite-title">
        <div className="career-container career-invite-inner">
          <div><h2 id="career-invite-title">Have a different role in mind?</h2>
            <p>Send your resume and tell us what you’d like to work on.</p></div>
          <a className="career-button" href={openApplicationHref()}><Mail aria-hidden="true" /> Send an open application</a>
        </div>
      </section>
    </div>
  )
}
