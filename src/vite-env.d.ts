/// <reference types="vite/client" />

declare module 'virtual:fibremax-tokens.css'

interface ImportMetaEnv {
  /** Set both to use Supabase; leave unset to run on local demo data. */
  readonly VITE_SUPABASE_URL?: string
  readonly VITE_SUPABASE_ANON_KEY?: string
}
