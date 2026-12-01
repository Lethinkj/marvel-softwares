import { supabase } from './supabase'

export interface CareerRole {
  id: string
  title: string
  department: string
  employment_type: string
  location: string
  experience: string
  summary: string
  skills: string[]
  is_published: boolean
  updated_at: string
}

const roleColumns = 'id,title,department,employment_type,location,experience,summary,skills,is_published,updated_at'

export function listOpenRoles(signal: AbortSignal) {
  return supabase.from('dev_career_roles')
    .select(roleColumns)
    .eq('is_published', true)
    .order('published_at', { ascending: false })
    .order('id')
    .abortSignal(signal)
    .returns<CareerRole[]>()
}

export function getOpenRole(id: string, signal: AbortSignal) {
  return supabase.from('dev_career_roles')
    .select(roleColumns)
    .eq('id', id)
    .eq('is_published', true)
    .abortSignal(signal)
    .maybeSingle<CareerRole>()
}
