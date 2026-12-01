import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowLeft, Send, X } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import Seo from '../components/Seo'
import { submitCareerApplication } from '../lib/careerApplications'
import { getOpenRole, type CareerRole } from '../lib/careerRoles'
import { CareerRoleMeta } from './Career'

type RoleResult =
  | { status: 'loading' | 'missing' | 'error' }
  | { status: 'ready'; role: CareerRole }

type ApplicationOutcome = 'saved' | 'closed'

function RoleApplication({ role, onClose }: { role: CareerRole; onClose: (outcome: ApplicationOutcome | null) => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const nameField = useRef<HTMLInputElement>(null)
  const requestId = useRef<string | null>(null)
  const [status, setStatus] = useState<'idle' | 'saving' | ApplicationOutcome>('idle')
  const [error, setError] = useState('')

  useEffect(() => {
    dialog.current?.showModal()
    nameField.current?.focus()
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (status !== 'idle') return
    const form = new FormData(event.currentTarget)
    const resume = String(form.get('resume') ?? '').trim()
    if (!String(form.get('name') ?? '').trim() || !/^https?:\/\/[^/\s\\]+/i.test(resume)) {
      setError('Enter your full name and a valid HTTP or HTTPS resume link.')
      return
    }
    setStatus('saving')
    setError('')
    try {
      requestId.current ??= crypto.randomUUID()
      const result = await submitCareerApplication(requestId.current, role.id, form)
      if (result.error?.code === 'P0002') {
        setStatus('closed')
        return
      }
      if (result.error?.code === '22023') {
        setStatus('idle')
        setError('Check your contact details and resume link, then try again.')
        return
      }
      if (result.error) throw result.error
      setStatus('saved')
    } catch {
      setStatus('idle')
      setError('We couldn’t send your application. Please try again.')
    }
  }

  return (
    <dialog
      ref={dialog}
      className="career-application"
      aria-labelledby="career-application-title"
      onClose={() => onClose(status === 'saved' || status === 'closed' ? status : null)}
      onCancel={event => { if (status === 'saving') event.preventDefault() }}
    >
      <div className="career-application-head">
        <div>
          <h2 id="career-application-title">Apply for this role</h2>
          <p>{role.title}</p>
        </div>
        <button type="button" className="career-close" aria-label="Close application" disabled={status === 'saving'} onClick={() => dialog.current?.close()}>
          <X aria-hidden="true" />
        </button>
      </div>
      {status === 'saved' || status === 'closed' ? (
        <div className="career-message" role="status">
          {status === 'saved' ? 'Application received. Thank you for applying to Marvel Softwares.' : 'This role is no longer accepting applications.'}
        </div>
      ) : (
        <form onSubmit={submit}>
          <fieldset className="career-application-fields" disabled={status === 'saving'}>
            <label className="career-application-wide">Full name <input ref={nameField} name="name" autoComplete="name" maxLength={120} required /></label>
            <label>Email <input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
            <label>Phone (optional) <input name="phone" type="tel" autoComplete="tel" maxLength={40} /></label>
            <label className="career-application-wide">Resume link
              <input name="resume" type="url" placeholder="https://…" maxLength={2048} required aria-describedby="resume-help" />
              <small id="resume-help">Use a link our hiring team can open.</small>
            </label>
            <label className="career-application-wide">Note to the hiring team (optional) <textarea name="note" rows={3} maxLength={3000} /></label>
          </fieldset>
          <p className="career-application-help">Marvel Softwares will use these details to review your application and contact you about this role.</p>
          {error && <p className="career-application-error" role="alert">{error}</p>}
          <button className="career-button" type="submit" disabled={status === 'saving'}>
            <Send aria-hidden="true" /> {status === 'saving' ? 'Submitting…' : 'Submit application'}
          </button>
        </form>
      )}
    </dialog>
  )
}

function RoleDetails({ id }: { id: string }) {
  const [result, setResult] = useState<RoleResult>({ status: 'loading' })
  const [retry, setRetry] = useState(0)
  const [showApplication, setShowApplication] = useState(false)
  const [outcome, setOutcome] = useState<ApplicationOutcome | null>(null)
  const applyButton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      try {
        const { data, error } = await getOpenRole(id, controller.signal)
        if (error) throw error
        if (!controller.signal.aborted) setResult(data ? { status: 'ready', role: data } : { status: 'missing' })
      } catch {
        if (!controller.signal.aborted) setResult({ status: 'error' })
      }
    }
    void load()
    return () => controller.abort()
  }, [id, retry])

  const role = result.status === 'ready' ? result.role : null
  return (
    <div className="career-page career-role-page">
      <Seo title={role ? `${role.title} | Marvel Softwares Careers` : 'Job opening | Marvel Softwares'} path={`/career/${encodeURIComponent(id)}`}
        description={role ? role.summary.slice(0, 160) : 'Explore job openings at Marvel Softwares.'}
        robots={result.status === 'missing' ? 'noindex, follow' : undefined} />
      <div className="career-container">
        <Link to="/#careers" className="career-back"><ArrowLeft aria-hidden="true" /> Back to openings</Link>
        {role ? (
          <article className="career-role-detail">
            <p className="career-kicker">{role.department}</p>
            <h1>{role.title}</h1>
            <CareerRoleMeta role={role} />
            <div className="career-role-description">
              <h2>About the role</h2>
              <p>{role.summary}</p>
              {role.skills.length > 0 && (
                <><h2>Skills</h2><ul className="career-skills">{role.skills.map(skill => <li key={skill}>{skill}</li>)}</ul></>
              )}
            </div>
            <button ref={applyButton} className="career-button" onClick={() => { if (!outcome) setShowApplication(true) }} aria-disabled={!!outcome}>
              {outcome === 'saved' ? 'Application submitted' : outcome === 'closed' ? 'Applications closed' : 'Apply now'}
            </button>
            {showApplication && <RoleApplication role={role} onClose={result => {
              setOutcome(result)
              setShowApplication(false)
              applyButton.current?.focus()
            }} />}
          </article>
        ) : (
          <div className="career-message" role="status">
            {result.status === 'loading' && 'Loading job details…'}
            {result.status === 'missing' && <h1>This role is no longer available.</h1>}
            {result.status === 'error' && (
              <>
                <h1>We couldn’t load this role.</h1>
                <button className="career-text-link" onClick={() => { setResult({ status: 'loading' }); setRetry(value => value + 1) }}>Try again</button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default function CareerRoleDetails() {
  const { roleId = '' } = useParams()
  return <RoleDetails key={roleId} id={roleId} />
}
