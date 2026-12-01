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

export function listOpenRoles(signal: AbortSignal) {
  return supabase.from('dev_career_roles')
    .select('id,title,department,employment_type,location,experience,summary,skills,is_published,updated_at')
    .eq('is_published', true)
    .order('published_at', { ascending: false })
    .order('id')
    .abortSignal(signal)
    .returns<CareerRole[]>()
}
