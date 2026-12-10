import { createDemoApi } from './demoApi.ts'
import { createSupabaseApi } from './supabaseApi.ts'
import type { FibremaxApi } from './types.ts'

export type { FibremaxApi }

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

/** True when no Supabase project is configured, so the app runs on demo data in this browser. */
export const isDemoMode = !url || !key

export const api: FibremaxApi = url && key ? createSupabaseApi(url, key) : createDemoApi()
