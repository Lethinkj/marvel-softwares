import { useEffect, useState, type FormEvent } from 'react'
import { ExternalLink } from 'lucide-react'
import { createCareerReviewClient } from '../../lib/supabase'
import type { CareerApplication } from '../../lib/careerApplications'

const pageSize = 20
const field = 'block mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base font-normal text-slate-900'
const timestamp = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

export default function CareerApplicationsInbox({ refreshKey }: { refreshKey: number }) {
  const [client] = useState(createCareerReviewClient)
  const [reviewer, setReviewer] = useState('')
  const [signingIn, setSigningIn] = useState(false)
  const [authError, setAuthError] = useState('')
  const [items, setItems] = useState<CareerApplication[]>([])
  const [page, setPage] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    if (!reviewer) return
    const controller = new AbortController()
    async function load() {
      setLoading(true)
      setLoadError('')
      setItems([])
      try {
        const access = await client.rpc('dev_can_review_career_applications').abortSignal(controller.signal)
        if (access.error || !access.data) throw access.error ?? new Error('Access denied')
        const { data, error } = await client.from('dev_career_applications')
          .select('id,role_title,full_name,email,phone,resume_url,cover_note,created_at')
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
          .range(page * pageSize, (page + 1) * pageSize)
          .abortSignal(controller.signal)
          .returns<CareerApplication[]>()
        if (error) throw error
        if (!controller.signal.aborted) {
          setHasMore(data.length > pageSize)
          setItems(data.slice(0, pageSize))
        }
      } catch {
        if (!controller.signal.aborted) setLoadError('Couldn’t load applications. Check your reviewer access or sign in again.')
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }
    void load()
    return () => controller.abort()
  }, [client, reviewer, page, refreshKey, revision])

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (signingIn) return
    const form = new FormData(event.currentTarget)
    const email = String(form.get('email') ?? '').trim()
    const password = String(form.get('password') ?? '')
    setSigningIn(true)
    setAuthError('')
    try {
      const { error } = await client.auth.signInWithPassword({ email, password })
      if (error) {
        setAuthError('Couldn’t sign in. Check your reviewer email and password.')
        return
      }
      const access = await client.rpc('dev_can_review_career_applications')
      if (access.error || !access.data) {
        await client.auth.signOut({ scope: 'local' })
        setAuthError(access.error?.code === 'PGRST202'
          ? 'The career applications migration has not been applied.'
          : 'This account does not have application reviewer access.')
        return
      }
      setLoading(true)
      setReviewer(email)
    } catch {
      setAuthError('Couldn’t verify reviewer access. Check your connection and try again.')
    } finally {
      setSigningIn(false)
    }
  }

  function signOut() {
    setReviewer('')
    setItems([])
    setPage(0)
    setHasMore(false)
    setLoadError('')
    void client.auth.signOut({ scope: 'local' })
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7 space-y-4" aria-labelledby="career-applications-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="career-applications-heading" className="text-lg font-bold">Job applications</h2>
        {reviewer && <button type="button" className="admin-btn-outline" onClick={signOut}>Sign out of inbox</button>}
      </div>
      {!reviewer ? (
        <form className="space-y-4 max-w-lg" onSubmit={signIn}>
          <p className="text-sm text-slate-600">Sign in with your hiring reviewer account to see candidate details.</p>
          <fieldset disabled={signingIn} className="space-y-3">
            <label className="block font-semibold">Reviewer email
              <input name="email" type="email" autoComplete="username" className={field} required />
            </label>
            <label className="block font-semibold">Password
              <input name="password" type="password" autoComplete="current-password" className={field} required />
            </label>
          </fieldset>
          {authError && <p role="alert" className="text-rose-700">{authError}</p>}
          <button type="submit" className="admin-btn-navy" disabled={signingIn}>
            {signingIn ? 'Signing in…' : 'Open application inbox'}
          </button>
        </form>
      ) : loading ? <p role="status">Loading applications…</p> : loadError ? (
        <div role="alert">
          <p className="text-rose-700">{loadError}</p>
          <button type="button" className="admin-btn-outline mt-3" onClick={() => setRevision(value => value + 1)}>Retry</button>
        </div>
      ) : (
        <>
          {items.length === 0 ? <p>No applications on this page.</p> : (
            <ul className="divide-y divide-slate-200">
              {items.map(item => (
                <li key={item.id} className="space-y-2 py-4 [overflow-wrap:anywhere]">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                    <h3 className="font-semibold">{item.full_name} · {item.role_title}</h3>
                    <time dateTime={item.created_at} className="text-sm text-slate-600">{timestamp.format(new Date(item.created_at))}</time>
                  </div>
                  <p className="flex flex-wrap gap-x-4 text-sm text-slate-700">
                    <a className="underline" href={`mailto:${encodeURIComponent(item.email)}`}>{item.email}</a>
                    {item.phone && <span>{item.phone}</span>}
                    {/^https?:\/\//i.test(item.resume_url) && (
                      <a className="inline-flex items-center gap-1 underline" href={item.resume_url} target="_blank" rel="noopener noreferrer">
                        View resume <ExternalLink size={14} aria-hidden="true" />
                      </a>
                    )}
                  </p>
                  {item.cover_note && <p className="whitespace-pre-wrap text-sm text-slate-700">{item.cover_note}</p>}
                </li>
              ))}
            </ul>
          )}
          {(page > 0 || hasMore) && (
            <nav className="flex flex-wrap items-center gap-3" aria-label="Application pages">
              <button type="button" className="admin-btn-outline" disabled={page === 0} onClick={() => setPage(value => value - 1)}>Previous</button>
              <span>Page {page + 1}</span>
              <button type="button" className="admin-btn-outline" disabled={!hasMore} onClick={() => setPage(value => value + 1)}>Next</button>
            </nav>
          )}
        </>
      )}
    </section>
  )
}
