import { useEffect, useState, type FormEvent } from 'react'
import { ExternalLink, Plus } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { ADMIN_SESSION_HEADER } from '../../utils/adminAuth'
import type { CareerRole } from '../../lib/careerRoles'
import CareerApplicationsInbox from './CareerApplicationsInbox'

interface Props {
  token: string
  refreshKey: number
}

const panel = 'rounded-2xl border border-slate-200 bg-white p-5 sm:p-7 space-y-4'
const field = 'block mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base font-normal text-slate-900'
const formFields = [
  { name: 'title', label: 'Job title', max: 140 },
  { name: 'department', label: 'Department', max: 80 },
  { name: 'location', label: 'Location or remote arrangement', max: 140 },
  { name: 'employment_type', label: 'Employment type', max: 80 },
  { name: 'experience', label: 'Experience (optional)', max: 100 },
] as const

function careerDatabaseError(error: unknown, fallback: string) {
  if (!error || typeof error !== 'object') return fallback
  const code = 'code' in error ? String(error.code) : ''
  const message = 'message' in error ? String(error.message) : ''
  if (code === 'PGRST202') {
    return 'Career database functions are unavailable. Run the latest db/career_roles_migration.sql in Supabase, then retry.'
  }
  if (code === '42501' || message.includes('invalid_or_expired_admin_session')) {
    return 'Your admin session has expired. Sign in again to continue.'
  }
  return fallback
}

type RoleEditor = { id: string; role?: CareerRole }

function RoleManager({ token, refreshKey }: Props) {
  const [roles, setRoles] = useState<CareerRole[]>([])
  const [editor, setEditor] = useState<RoleEditor | null>(null)
  const [revision, setRevision] = useState(0)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [loadError, setLoadError] = useState('')
  const [deleteError, setDeleteError] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      setLoading(true)
      setLoadError('')
      try {
        const result = await supabase.rpc('dev_list_career_roles')
          .order('is_published', { ascending: false }).order('updated_at', { ascending: false })
          .order('id').setHeader(ADMIN_SESSION_HEADER, token).abortSignal(controller.signal).returns<CareerRole[]>()
        if (result.error) throw result.error
        if (!controller.signal.aborted) setRoles((result.data as CareerRole[] | null) ?? [])
      } catch (cause) {
        if (!controller.signal.aborted) {
          setLoadError(careerDatabaseError(
            cause,
            'Couldn’t load roles. Check your connection and that the career roles migration has been applied.',
          ))
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }
    void load()
    return () => controller.abort()
  }, [token, refreshKey, revision])

  function edit(role?: CareerRole) {
    setError('')
    setNotice('')
    setEditor({ id: role?.id ?? crypto.randomUUID(), role })
  }

  async function deleteRole(role: CareerRole) {
    if (editor || deletingId !== null) return
    if (!window.confirm(`Delete “${role.title}”? The listing will be removed. Existing applications will be kept.`)) return

    setDeleteError('')
    setNotice('')
    setDeletingId(role.id)
    try {
      const { error } = await supabase.rpc('dev_delete_career_role', {
        p_id: role.id,
        p_expected_updated_at: role.updated_at,
      }).setHeader(ADMIN_SESSION_HEADER, token)
      if (error?.message.includes('career_role_conflict')) {
        setDeleteError('This role changed before it could be deleted. Review the refreshed listing before trying again.')
        setRevision(n => n + 1)
      } else if (error) {
        throw error
      } else {
        setRoles(current => current.filter(item => item.id !== role.id))
        setNotice(`“${role.title}” was deleted.`)
        setRevision(n => n + 1)
      }
    } catch (cause) {
      setDeleteError(careerDatabaseError(cause, 'Couldn’t confirm that the listing was deleted. Please try again.'))
    } finally {
      setDeletingId(null)
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editor || saving) return
    const form = new FormData(event.currentTarget)
    const value = (name: string) => String(form.get(name) ?? '').trim()
    const record = {
      title: value('title'), department: value('department'), location: value('location'),
      employment_type: value('employment_type'), experience: value('experience'), summary: value('summary'),
      skills: [...new Set(value('skills').split(',').map(s => s.trim()).filter(Boolean))],
      is_published: form.has('is_published'),
    }
    setError('')
    setNotice('')
    if (!record.title || !record.department || !record.employment_type || !record.location || !record.summary) {
      setError('Enter a job title, department, location, employment type and description.')
      return
    }

    setSaving(true)
    try {
      const query = editor.role
        ? supabase.rpc('dev_update_career_role', {
            p_id: editor.id,
            p_expected_updated_at: editor.role.updated_at,
            p_title: record.title,
            p_department: record.department,
            p_employment_type: record.employment_type,
            p_location: record.location,
            p_experience: record.experience,
            p_summary: record.summary,
            p_skills: record.skills,
            p_is_published: record.is_published,
          })
        : supabase.rpc('dev_create_career_role', {
            p_id: editor.id,
            p_title: record.title,
            p_department: record.department,
            p_employment_type: record.employment_type,
            p_location: record.location,
            p_experience: record.experience,
            p_summary: record.summary,
            p_skills: record.skills,
            p_is_published: record.is_published,
          })
      const result = await query.setHeader(ADMIN_SESSION_HEADER, token).maybeSingle()
      if (result.error) {
        if (result.error.code === '23505') throw new Error('This role already exists. Refresh the list to see the saved copy.')
        if (result.error.code === 'PGRST202') {
          throw new Error('Career database functions are unavailable. Run the latest db/career_roles_migration.sql in Supabase, then try again.')
        }
        if (result.error.message.includes('career_role_conflict')) {
          throw new Error('This role changed since you opened it. Refresh the list and reopen it to edit the latest version.')
        }
        if (result.error.code === '42501') {
          throw new Error('Your admin session has expired. Sign in again to continue.')
        }
        throw new Error('The role could not be saved. Check your connection and publishing access, then try again.')
      }
      if (!result.data) throw new Error('This role changed since you opened it. Refresh the list and reopen it to edit the latest version.')
      setEditor(null)
      setNotice(record.is_published ? `“${record.title}” is published on the careers page.` : `“${record.title}” is saved as a draft.`)
      setRevision(n => n + 1)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The role could not be saved. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      {notice && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-emerald-800">{notice}</p>}
      {editor && (
        <form key={editor.id} onSubmit={save} className={panel} aria-labelledby="career-editor-heading">
          <h2 id="career-editor-heading" className="text-lg font-bold">{editor.role ? 'Edit role' : 'New role'}</h2>
          <fieldset disabled={saving} className="grid gap-4 sm:grid-cols-2">
            {formFields.map(({ name, label, max }) => (
              <label key={name} className="font-semibold">{label}
                <input name={name} className={field} defaultValue={editor.role?.[name]}
                  required={name !== 'experience'} maxLength={max} autoFocus={name === 'title'} />
              </label>
            ))}
            <label className="font-semibold">Skills (comma-separated, optional)
              <input name="skills" className={field} defaultValue={editor.role?.skills.join(', ')} />
            </label>
            <label className="font-semibold sm:col-span-2">Role description
              <textarea name="summary" required rows={5} maxLength={6000} defaultValue={editor.role?.summary} className={field} />
            </label>
            <label className="flex items-center gap-2 font-semibold sm:col-span-2">
              <input type="checkbox" name="is_published" defaultChecked={editor.role?.is_published ?? true} />
              Show on the public careers page
            </label>
          </fieldset>
          {error && <p role="alert" className="text-rose-700">{error}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={saving} className="admin-btn-navy">{saving ? 'Saving…' : 'Save role'}</button>
            <button type="button" disabled={saving} onClick={() => setEditor(null)} className="admin-btn-outline">Cancel</button>
          </div>
        </form>
      )}
      <section className={panel} aria-labelledby="career-admin-list">
        <div className="flex items-center justify-between gap-3">
          <h2 id="career-admin-list" className="text-lg font-bold">Role listings</h2>
          {!editor && <button className="admin-btn-navy" disabled={deletingId !== null} onClick={() => edit()}><Plus size={16} /> New role</button>}
        </div>
        {deleteError && <p role="alert" className="text-rose-700">{deleteError}</p>}
        {loading ? <p role="status">Loading roles…</p> : loadError ? (
          <div role="alert">
            <p>{loadError}</p>
            <button className="admin-btn-outline mt-3" onClick={() => setRevision(n => n + 1)}>Retry</button>
          </div>
        ) : roles.length === 0 ? <p>No roles yet. Add your first opening above.</p> : (
          <ul className="divide-y divide-slate-200">
            {roles.map(role => (
              <li key={role.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                <div className="min-w-0 flex-1 break-words">
                  <h3 className="font-semibold">{role.title}</h3>
                  <p className="text-sm text-slate-600">{role.department} · {role.location}</p>
                </div>
                <span className={`rounded-full px-3 py-1 text-sm ${role.is_published ? 'bg-green-50 text-green-800' : 'bg-slate-100 text-slate-700'}`}>
                  {role.is_published ? 'Published' : 'Draft'}
                </span>
                <div className="flex flex-wrap gap-2">
                  {role.is_published && (
                    <a className="admin-btn-outline" href={`/career/${encodeURIComponent(role.id)}`} target="_blank" rel="noreferrer"
                      aria-label={`View ${role.title}`}>View <ExternalLink size={14} aria-hidden="true" /></a>
                  )}
                  <button type="button" className="admin-btn-outline" disabled={!!editor || deletingId !== null}
                    aria-label={`Edit ${role.title}`} onClick={() => edit(role)}>Edit</button>
                  <button type="button" className="admin-btn-outline" disabled={!!editor || deletingId !== null}
                    aria-label={`Delete ${role.title}`} onClick={() => void deleteRole(role)}>
                    <span className="text-rose-700">{deletingId === role.id ? 'Deleting…' : 'Delete'}</span>
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}

export default function CareerRolesPanel(props: Props) {
  const [view, setView] = useState<'roles' | 'applications'>('roles')

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-bold">Career openings</h1>
          <p className="mt-1 text-slate-600">Create, publish, edit or delete job listings.</p></div>
        <a className="admin-btn-outline" href="/#careers" target="_blank" rel="noreferrer"><ExternalLink size={16} /> View careers section</a>
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Careers tools">
        <button type="button" className={view === 'roles' ? 'admin-btn-navy' : 'admin-btn-outline'}
          aria-pressed={view === 'roles'} onClick={() => setView('roles')}>Role listings</button>
        <button type="button" className={view === 'applications' ? 'admin-btn-navy' : 'admin-btn-outline'}
          aria-pressed={view === 'applications'} onClick={() => setView('applications')}>Applications</button>
      </div>
      <div hidden={view !== 'roles'} className={view === 'roles' ? 'space-y-5' : undefined}>
        <RoleManager {...props} />
      </div>
      <div hidden={view !== 'applications'}>
        <CareerApplicationsInbox refreshKey={props.refreshKey} />
      </div>
    </div>
  )
}
