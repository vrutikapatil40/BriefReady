import { createClient } from '@supabase/supabase-js'
import { projectId, publicAnonKey } from '../utils/supabase/info'

const key = `briefready-${projectId}`
const callbackKey = `${key}-recovery`
const callback = new URL(window.location.href)
const isRecoveryCallback = callback.searchParams.get('auth') === 'recovery'
let remember = !isRecoveryCallback && localStorage.getItem(key) !== null

export function rememberSession(value: boolean) { remember = value }
export const recoveryAccount = () => sessionStorage.getItem(callbackKey)
export function markRecovery(id: string | null) {
  if (id) sessionStorage.setItem(callbackKey, id)
  else sessionStorage.removeItem(callbackKey)
}
export const authRedirect = (recovery = false) => {
  const url = new URL(window.location.pathname, window.location.origin)
  if (recovery) url.searchParams.set('auth', 'recovery')
  return url.href
}

export const supabase = createClient(`https://${projectId}.supabase.co`, publicAnonKey, {
  auth: {
    flowType: 'pkce',
    detectSessionInUrl: false,
    storageKey: key,
    storage: {
      getItem: name => name === key
        ? sessionStorage.getItem(name) ?? localStorage.getItem(name)
        : localStorage.getItem(name),
      setItem: (name, value) => {
        if (name !== key) { localStorage.setItem(name, value); return }
        const [target, other] = remember ? [localStorage, sessionStorage] : [sessionStorage, localStorage]
        target.setItem(name, value)
        other.removeItem(name)
      },
      removeItem: name => {
        sessionStorage.removeItem(name)
        localStorage.removeItem(name)
      },
    },
  },
})

export function hasStoredSession() {
  return sessionStorage.getItem(key) !== null || localStorage.getItem(key) !== null
}

// A single exchange survives React Strict Mode's effect replay.
const code = callback.searchParams.get('code')
export const authReady = (async () => {
  const callbackError = callback.searchParams.has('error') || new URLSearchParams(callback.hash.slice(1)).has('error')
  if (!code && !isRecoveryCallback && !callbackError) return ''
  const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
    if (event === 'PASSWORD_RECOVERY' && session) markRecovery(session.user.id)
  })
  try {
    if (!code || callbackError) return 'This email link is invalid or expired. Request a new link.'
    const { data, error } = await supabase.auth.exchangeCodeForSession(code)
    if (error || !data.user) return 'This email link is invalid, expired, or opened in a different browser. Request a new link.'
    return ''
  } finally {
    subscription.unsubscribe()
    window.history.replaceState(window.history.state, '', callback.pathname)
  }
})()

export const projectTable = 'briefready_projects'

// Use the current session's bearer token on every FastAPI request.
export async function api<T>(path: string, init: RequestInit = {}, text = false): Promise<T> {
  const { data: { session }, error } = await supabase.auth.getSession()
  if (error || !session?.access_token) throw new Error('Sign in again to access your projects.')
  const headers = new Headers(init.headers)
  headers.set('Authorization', 'Bearer ' + session.access_token)
  if (typeof init.body === 'string') headers.set('Content-Type', 'application/json')
  let response: Response
  try {
    response = await fetch('/api' + path, { ...init, headers, cache: 'no-store' })
  } catch { throw new Error('Could not reach FastAPI. Start the backend and retry.') }
  if (!response.ok) {
    let message = `Request failed (HTTP ${response.status}).`
    try { const value = await response.json(); if (typeof value.detail === 'string') message = value.detail } catch { /* non-JSON error */ }
    throw new Error(message)
  }
  if (text) return await response.text() as T
  return await response.json() as T
}
