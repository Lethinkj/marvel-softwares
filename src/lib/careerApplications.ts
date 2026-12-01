import { supabase } from './supabase'

export interface CareerApplication {
  id: string
  role_title: string
  full_name: string
  email: string
  phone: string | null
  resume_url: string
  cover_note: string | null
  created_at: string
}

export function submitCareerApplication(id: string, roleId: string, form: FormData) {
  const value = (name: string) => String(form.get(name) ?? '').trim()
  return supabase.rpc('dev_submit_career_application', {
    request_id: id,
    opening_id: roleId,
    applicant_name: value('name'),
    applicant_email: value('email'),
    applicant_phone: value('phone'),
    applicant_resume_url: value('resume'),
    applicant_note: value('note'),
  })
}
