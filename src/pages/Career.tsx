import { useEffect, useState } from 'react'
import { ArrowRight, BriefcaseBusiness, Clock3, MapPin } from 'lucide-react'
import { Link } from 'react-router-dom'
import { siteConfig } from '../data/siteData'
import { listOpenRoles, type CareerRole } from '../lib/careerRoles'
import { hasSupabaseConfig } from '../lib/supabase'
import './Career.css'

function openApplicationHref() {
  const subject = 'Open application — Marvel Softwares'
  const body = [
    'Hi Marvel Softwares team,', '',
    'I would like to introduce myself for a future opening.',
    '', 'Name:', 'Current location:', 'Portfolio / GitHub / LinkedIn:', '', 'My resume is attached.',
  ].join('\n')
  return `mailto:${siteConfig.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}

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
