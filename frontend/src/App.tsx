import { useEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import type { User } from '@supabase/supabase-js'
import { api, authReady, authRedirect, hasStoredSession, markRecovery, recoveryAccount, rememberSession, supabase } from './backend'

const icons: Record<string, string> = {
  logo: 'M6 3h8l4 4v13H6zM14 3v5h5M9 12h6M9 16h4', dashboard: 'M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z',
  folder: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z', plus: 'M12 5v14M5 12h14',
  spark: 'M12 2l2.5 6.5L21 11l-6.5 2.5L12 20l-2.5-6.5L3 11l6.5-2.5L12 2zM20 16v6M17 19h6M5 2v4M3 4h4',
  calendar: 'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM16 3v4M8 3v4M3 10h18',
  settings: 'M10 3h4l1 3 3 1 3 2-1 3 1 3-3 2-3 1-1 3h-4l-1-3-3-1-3-2 1-3-1-3 3-2 3-1zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z', logout:'M10 17l5-5-5-5m5 5H3m9-8h7a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-7',
  search: 'M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0zM14.5 14.5L21 21', bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12a2 2 0 0 0 4 0',
  sun: 'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5', moon:'M20 15A8 8 0 0 1 9 4a8.5 8.5 0 1 0 11 11z',
  chevron: 'M6 9l6 6 6-6', arrow: 'M4 12h15m-6-6 6 6-6 6', clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM12 7v5l3 2',
  check: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM8 12l3 3 5-6', alert: 'M10 4 2.5 18a1.5 1.5 0 0 0 1.3 2h16.4a1.5 1.5 0 0 0 1.3-2L14 4a2.3 2.3 0 0 0-4 0zM12 9v4m0 3h.01',
  chat: 'M21 11a8.5 8.5 0 0 1-8.5 8.5c-1.3 0-2.5-.3-3.5-.7L4 21l1.4-4.5A8.5 8.5 0 1 1 21 11zM10 10h5m-5 4h3',
  more: 'M5 12h.01M12 12h.01M19 12h.01', box: 'M3 7l9-4 9 4-9 4-9-4zm0 0v10l9 4 9-4V7m-9 4v10', phone:'M8 3h8a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM11 17h2',
  globe:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM3 12h18M12 3a15 15 0 0 1 0 18 15 15 0 0 1 0-18z',
  upload:'M12 16V4m-5 5 5-5 5 5M4 15v5h16v-5', download:'M12 4v12m-5-5 5 5 5-5M4 16v4h16v-4', menu:'M4 6h16M4 12h16M4 18h16', x:'m6 6 12 12M6 18 18 6', eye:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  mail:'M3 5h18v14H3zM3 6l9 7 9-7', lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3', user:'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2', hide:'M3 3l18 18M10 5a10 10 0 0 1 2 0c6 0 10 7 10 7a19 19 0 0 1-4 4M6 6c-2 2-4 6-4 6s4 7 10 7a9 9 0 0 0 4-1',
}
function Icon({ name, size = 19 }: { name: string; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={name === 'more' ? 3 : 1.7} strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d={icons[name] || icons.folder} /></svg>
}

function HeroArt() {
  const nodes = [[350, 31], [409, 109], [243, 42], [208, 134], [457, 52], [310, 155]]
  return <svg aria-hidden="true" viewBox="0 0 500 190" className="pointer-events-none absolute inset-y-0 right-0 h-full w-[53%] opacity-70 max-md:w-[65%] max-md:opacity-30">
    <defs>
      <pattern id="dots" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="0.95" fill="#c0a7ff" opacity=".3"/></pattern>
      <radialGradient id="glow"><stop stopColor="#9461ff" stopOpacity=".55"/><stop offset="1" stopColor="#6c3bef" stopOpacity="0"/></radialGradient>
      <linearGradient id="tile" x2="1" y2="1"><stop stopColor="#a280ff"/><stop offset="1" stopColor="#4e27a4"/></linearGradient>
    </defs>
    <ellipse cx="328" cy="100" rx="192" ry="120" fill="url(#glow)"/>
    <path d="M120 0H500V190H90Z" fill="url(#dots)"/>
    <g fill="none" stroke="#aa8cf8" opacity=".55">
      <ellipse cx="318" cy="98" rx="142" ry="45" transform="rotate(-16 318 98)"/>
      <ellipse cx="318" cy="98" rx="151" ry="58" transform="rotate(16 318 98)"/>
      <path d="M208 134 243 42 350 31 457 52 409 109 310 155Z M243 42l67 113 40-124 59 78-166-67"/>
    </g>
    {nodes.map(([x,y]) => <g key={x}><circle cx={x} cy={y} r="8" fill="#ad84ff" opacity=".19"/><circle cx={x} cy={y} r="3" fill="#decaff"/></g>)}
    <g transform="translate(318 96) rotate(-13)">
      <rect x="-41" y="-36" width="82" height="82" rx="21" fill="#2b1763" stroke="#8658f0"/>
      <rect x="-41" y="-44" width="82" height="82" rx="21" fill="url(#tile)" stroke="#c2a2ff"/>
      <path d="M0-27c4 16 8 20 24 24C8 1 4 5 0 21-4 5-8 1-24-3-8-7-4-11 0-27ZM22 10v15m-7.5-7.5h15" stroke="#f4eaff" strokeWidth="2.2" fill="none" strokeLinejoin="round"/>
    </g>
    <path d="M153 63v12m-6-6h12m299 80v12m-6-6h12M396 20v8m-4-4h8" stroke="#d6bdff" opacity=".8"/>
  </svg>
}

const categories = ['Software Development', 'Mobile App', 'Web Design', 'Academic Research', 'Startup Planning', 'Business Operations', 'Freelance', 'Other']
const stages = ['Draft', 'Requirements collected', 'AI review', 'Clarifications', 'Approval', 'Completed']
const tones: Record<string, string> = {
  purple: 'bg-[#aa83ff]/15 text-[var(--purple)]', blue: 'bg-[#608bff]/15 text-[var(--blue)]', green: 'bg-[#38d8aa]/15 text-[var(--green)]', amber: 'bg-[#ffba63]/15 text-[var(--amber)]', red: 'bg-[#ff7788]/15 text-[var(--red)]',
}
const colorVars: Record<string,string> = {purple:'var(--purple)',blue:'var(--blue)',green:'var(--green)',amber:'var(--amber)',red:'var(--red)'}
type Finding = { kind: number; text: string; resolved?: boolean; answer?: string; questionId?: string }
type Candidate = { id: string; title: string; type: string; evidence: string; source: number }
type Suggestion = { id: string; title: string; reason: string }
type AnalysisResult = { requirements: Candidate[]; suggestions: Suggestion[]; gaps: {id:string;question:string}[]; method: string }
type Plan = { tasks: {name:string;start:string;end:string;hours:number}[]; hours:number; cost:number; currency:string; finish:string; deadline:string|null; risk:boolean; assumptions:string }
type FinalBrief = { requirements:Candidate[]; suggestions:Suggestion[]; plan:Plan; open_questions:{question:string}[] }
type ProjectContent = { name: string; category: string; due?: number; stage: number; icon: string; tone: string; findings: Finding[]; brief?: string; requirements?: string; completedBrief?: string; tasks: boolean[]; analysis?: AnalysisResult; answers?: Record<string,string>; final?: FinalBrief; plan_tasks?: boolean[] }
type Project = ProjectContent & { id: string; created: number; revision: number }
type ProjectRow = { id: string; created_at: string; revision: number; content: ProjectContent }
const unpack = (row: ProjectRow): Project => ({ ...row.content, stage: row.content.stage===5&&!row.content.final?1:row.content.stage, due: row.content.due ?? undefined, id: row.id, created: Date.parse(row.created_at), revision: row.revision })
const kinds = [
  { name: 'Requirement gaps', icon: 'alert', tone: 'amber' },
  { name: 'Ambiguous requirements', icon: 'chat', tone: 'purple' },
  { name: 'Contradictions', icon: 'alert', tone: 'red' },
  { name: 'Irrelevant information', icon: 'eye', tone: 'blue' },
  { name: 'Pending clarifications', icon: 'chat', tone: 'blue' },
]
function relative(days: number) { const d = new Date(); d.setDate(d.getDate() + days); return d.getTime() }
const date = (time: number) => new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(time)
const daysLeft = (time: number) => { const target = new Date(time); const current = new Date(); return Math.round((Date.UTC(target.getFullYear(),target.getMonth(),target.getDate()) - Date.UTC(current.getFullYear(),current.getMonth(),current.getDate())) / 86400000) }
const isRisk = (p: Project) => p.final?.plan.risk ?? (p.stage < 5 && p.due !== undefined && daysLeft(p.due) <= 3)
const status = (p: Project) => p.stage === 5 ? ['Completed','green'] : p.stage >= 2 ? ['Under review','purple'] : ['In progress','blue']
const analysis = (p: Project) => p.analysis ? (p.findings.length ? 'Findings available' : 'Analysis complete') : 'Not analyzed'
const taskLabels = ['Collect project requirements', 'Review findings and clarify scope', 'Approve and export final brief']

const panel = 'rounded-[15px] border border-[var(--line)] bg-[var(--panel)]'
const iconButton = 'relative inline-grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--text)]'
const primary = 'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#7944df] px-4 text-sm font-semibold text-white hover:bg-[#6831cb] disabled:cursor-not-allowed disabled:bg-[#554475]'
const secondary = 'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-[var(--line)] px-3 text-sm font-semibold hover:bg-[var(--hover)]'
const link = 'inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold text-[var(--purple)] hover:underline'
const field = 'min-h-11 w-full rounded-lg border border-[var(--line)] bg-[var(--background)] px-3 py-2 text-[var(--text)]'
const nav = [['dashboard','Dashboard'],['folder','My Projects'],['plus','Create Project'],['spark','AI Insights'],['calendar','Timeline & Tasks']]
const actions = [['plus','Create New Project'],['upload','Upload Project Brief'],['spark','Continue Previous Analysis'],['chat','Review Pending Clarifications'],['download','Download Completed Brief']]
type Modal = { type: 'new'|'upload'|'details'|'continue'|'rename'|'delete'|'signout'|'download'; id?: string }

function Section({ title, subtitle, action, icon }: { title: string; subtitle?: string; action?: ReactNode; icon?: string }) {
  return <header className="flex min-w-0 items-start justify-between gap-2">
    <div className="flex min-w-0 items-start gap-3">{icon && <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${tones.purple}`}><Icon name={icon}/></span>}<div><h2 className="text-[19px] leading-6 font-semibold tracking-[-.025em]">{title}</h2>{subtitle && <p className="mt-1 text-sm text-[var(--muted)]">{subtitle}</p>}</div></div>{action}
  </header>
}
function Badge({ children, tone }: {children: ReactNode; tone: string}) {
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${tones[tone]}`}><span className="size-1.5 rounded-full bg-current"/>{children}</span>
}
function Progress({ value, tone = 'purple', label }: { value: number; tone?: string; label: string }) {
  return <div aria-label={label} role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} className="h-1.5 overflow-hidden rounded-full bg-[var(--track)]"><div className="h-full rounded-full" style={{width:`${value}%`, background:colorVars[tone]}}/></div>
}
function Dialog({ children, title, close }: {children: ReactNode; title: string; close: () => void}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const dialog = ref.current; dialog?.showModal(); return () => dialog?.close() }, [])
  return <dialog ref={ref} onCancel={(e)=>{e.preventDefault();close()}} onClick={e=>{if(e.target===e.currentTarget)close()}} aria-labelledby="dialog-title" className={`fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg overflow-auto p-0 text-[var(--text)] backdrop:bg-black/65 ${panel}`}>
    <div className="p-5 sm:p-6"><div className="mb-4 flex items-center justify-between gap-4"><h2 id="dialog-title" className="text-xl font-bold">{title}</h2><button type="button" aria-label="Close dialog" className={iconButton} onClick={close}><Icon name="x"/></button></div>{children}</div>
  </dialog>
}
export default function App() {
  const [dark,setDark] = useState(true)
  const [user,setUser] = useState<User|null>(null)
  const [ready,setReady] = useState(false)
  const [authNotice,setAuthNotice] = useState('')
  const [reset,setReset] = useState(false)
  useEffect(() => {
    let live = true
    const apply = (account: User | null) => {
      if (!live) return
      const verified = account?.email_confirmed_at ? account : null
      setUser(verified)
      setReset(Boolean(verified && recoveryAccount() === verified.id))
      if(verified) setDark(verified.user_metadata.theme !== 'light')
    }
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if(event==='SIGNED_OUT') markRecovery(null)
      if(event==='PASSWORD_RECOVERY' && session && hasStoredSession()) markRecovery(session.user.id)
      if(event!=='INITIAL_SESSION') apply(hasStoredSession() ? session?.user ?? null : null)
    })
    void (async () => {
      try {
        const message = await authReady
        const { data: { user: account } } = await supabase.auth.getUser()
        if(live) { apply(account); setAuthNotice(message) }
      } catch {
        if(live) setAuthNotice('Unable to check your session. Please sign in again.')
      } finally {
        if(live) setReady(true)
      }
    })()
    return () => {live=false;subscription.unsubscribe()}
  },[])

  return <div className={`min-h-screen bg-[var(--background)] font-sans text-[var(--text)] ${dark?'[color-scheme:dark] [--background:#0c1020] [--side:#101426] [--panel:#14192c] [--line:#262d45] [--hover:#212740] [--track:#282e46] [--text:#f3f2fb] [--muted:#a5aec8] [--purple:#bb9bff] [--blue:#9bb8ff] [--green:#65e1b6] [--amber:#ffc380] [--red:#ffa0ad]':'[color-scheme:light] [--background:#f5f5fb] [--side:#fff] [--panel:#fff] [--line:#dce0ed] [--hover:#eeecfa] [--track:#e8e4f4] [--text:#15172c] [--muted:#4e5672] [--purple:#6531c4] [--blue:#2852a8] [--green:#087653] [--amber:#8a4909] [--red:#ae344b]'}`}>
    {!ready ? <main className="grid min-h-dvh place-items-center p-6"><p role="status">Checking your session…</p></main> : user&&!reset ? <Dashboard key={user.id} user={user} dark={dark} setDark={setDark}/> : <AuthPage key={reset?'reset':'auth'} dark={dark} toggleTheme={()=>setDark(!dark)} reset={reset} initialMessage={authNotice} onReset={()=>{setReset(false);setUser(null);setAuthNotice('Password updated. Sign in with your new password.')}}/>}
  </div>
}

type AuthMode = 'login' | 'signup' | 'recovery' | 'reset'

function AuthPage({dark,toggleTheme,reset,initialMessage,onReset}: {dark:boolean; toggleTheme:()=>void; reset:boolean; initialMessage:string; onReset:()=>void}) {
  const [mode,setMode] = useState<AuthMode>(reset?'reset':'login')
  const [password,setPassword] = useState('')
  const [visible,setVisible] = useState<Record<string,boolean>>({})
  const [message,setMessage] = useState(initialMessage)
  const [busy,setBusy] = useState(false)
  const [errors,setErrors] = useState<Record<string,string>>({})
  const heading = useRef<HTMLHeadingElement>(null)
  const formRef = useRef<HTMLFormElement>(null)
  useEffect(()=>{heading.current?.focus()},[mode])
  const signup = mode==='signup'
  const recovery = mode==='recovery'
  const resetting = mode==='reset'
  const newPassword = signup || resetting
  const score = password.length>=8 ? (password.length>=12?1:0)+(/[a-z]/.test(password)&&/[A-Z]/.test(password)?1:0)+(/[0-9]/.test(password)?1:0)+(/[^a-zA-Z0-9]/.test(password)?1:0) : 0
  function switchMode(next:AuthMode) {
    setMode(next);setVisible({});setPassword('');setMessage('');setErrors({})
  }
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if(busy)return
    const form=event.currentTarget
    const data=new FormData(form)
    const email=String(data.get('email')||'').trim()
    const entered=String(data.get('password')||'')
    const fullName=String(data.get('fullName')||'').trim()
    const invalid:Record<string,string>={}
    if(signup&&(!fullName||fullName.length>80))invalid.fullName='Enter a full name of up to 80 characters.'
    if(!resetting&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))invalid.email='Enter a valid email address.'
    if(!recovery&&!entered)invalid.password='Enter a password.'
    else if(newPassword&&(entered.length<8||new TextEncoder().encode(entered).length>72))invalid.password='Use at least 8 characters and no more than 72 bytes.'
    if(newPassword&&(!data.get('confirm')||entered!==data.get('confirm')))invalid.confirm='Enter the same password in both fields.'
    setErrors(invalid)
    if(Object.keys(invalid).length) {
      setMessage('')
      formRef.current?.querySelector<HTMLInputElement>(`[name="${Object.keys(invalid)[0]}"]`)?.focus()
      return
    }
    setBusy(true);setMessage('')
    try {
      if(resetting) {
        const { error } = await supabase.auth.updateUser({ password:entered })
        if(error) {setMessage(error.code==='weak_password'?'This password does not meet the security requirements. Try a stronger password.':error.code==='same_password'?'Choose a password different from your current one.':'Unable to update the password. Request a new recovery link if this one expired.');return}
        const { error: signOutError }=await supabase.auth.signOut({scope:'global'})
        if(signOutError) {setMessage('Password updated, but we couldn’t end your sessions. Try signing out again.');return}
        markRecovery(null);onReset()
      } else if(recovery) {
        const { error }=await supabase.auth.resetPasswordForEmail(email,{redirectTo:authRedirect(true)})
        setMessage(error && (!error.status||error.status>=500||error.status===429)?'Could not request a reset link right now. Try again later.':'If an account exists, a recovery link will arrive by email. Open it in this browser.')
      } else if(signup) {
        rememberSession(false)
        const { error }=await supabase.auth.signUp({email,password:entered,options:{data:{full_name:fullName},emailRedirectTo:authRedirect()}})
        setMessage(error?.code==='weak_password'?'This password does not meet the security requirements. Try a stronger password.':error&&error.code!=='user_already_exists'?'Registration could not be completed. '+(error.code==='signup_disabled'?'Email sign-ups are disabled. Ask the workspace administrator.':'Check your email address, connection and Supabase Auth configuration, then retry.'):'Check your email for a verification link. If you already have an account, sign in or reset your password.')
      } else {
        rememberSession(data.get('remember')==='on')
        const { error }=await supabase.auth.signInWithPassword({email,password:entered})
        if(error) setMessage(error.code==='email_not_confirmed'?'Verify your email before signing in.':error.code==='invalid_credentials'?'Email or password is incorrect.':'Could not sign in right now. Please try again.')
      }
    } catch {setMessage('Could not reach the authentication service. Please try again.')}
    finally {form.querySelectorAll<HTMLInputElement>('[name="password"], [name="confirm"]').forEach(input=>{input.value=''});setPassword('');setVisible({});setBusy(false)}
  }
  const brand = <div className="inline-flex items-center gap-3"><span className="relative grid size-10 place-items-center rounded-[11px] bg-gradient-to-br from-[#a57bff] to-[#6a39d8] text-white shadow-[0_3px_14px_#7544d855]"><Icon name="logo" size={22}/><span className="absolute top-1.5 right-1.5 size-1 rounded-full bg-white"/></span><span className="text-[23px] font-bold tracking-[-.06em]">Brief<span className="text-[var(--purple)]">Ready</span></span></div>
  const authField = (name:string,label:string,icon:string,placeholder:string,type:string,autoComplete:string) => {
    const secret=type==='password'
    const describedBy=[errors[name]?`${name}-error`:'',newPassword&&name==='password'?'strength':''].filter(Boolean).join(' ')
    return <div className="space-y-1.5">
      <label htmlFor={`auth-${name}`} className="text-sm font-semibold">{label}</label>
      <div className="relative">
        <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-[var(--muted)]"><Icon name={icon} size={17}/></span>
        <input id={`auth-${name}`} name={name} type={secret&&visible[name]?'text':type} autoComplete={autoComplete} required aria-invalid={Boolean(errors[name])} aria-describedby={describedBy||undefined} placeholder={placeholder} maxLength={name==='email'?254:name==='fullName'?80:undefined} onChange={newPassword&&name==='password'?e=>setPassword(e.target.value):undefined} className={`${field} min-h-12 pl-10 ${secret?'pr-12':''} placeholder:text-[var(--muted)] ${errors[name]?'border-[var(--red)]':''}`}/>
        {secret&&<button type="button" aria-label={`${visible[name]?'Hide':'Show'} ${name==='confirm'?'confirmation password':'password'}`} aria-controls={`auth-${name}`} className={`${iconButton} absolute inset-y-0 right-0 my-auto`} onClick={()=>setVisible(prev=>({...prev,[name]:!prev[name]}))}><Icon name={visible[name]?'hide':'eye'} size={17}/></button>}
      </div>
      {errors[name]&&<p id={`${name}-error`} className="text-sm text-[var(--red)]">{errors[name]}</p>}
    </div>
  }
  return <main className="min-h-dvh lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
    <aside className="relative isolate hidden min-h-dvh flex-col overflow-hidden border-r border-[#352756] bg-[radial-gradient(ellipse_at_50%_48%,#35205e_0%,#1b1634_49%,#111528_83%)] px-10 pt-10 pb-9 text-[#f3f2fb] [--purple:#bb9bff] lg:flex xl:px-16">
      <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(circle,#ba9aff30_1px,transparent_1px)] [background-size:25px_25px] [mask-image:linear-gradient(transparent,#000_42%,transparent)]"/>
      <div>{brand}</div>
      <div className="mx-auto my-auto w-full max-w-[490px] py-10">
        <span className="inline-flex items-center gap-2 rounded-full border border-[#b896ff]/40 bg-[#a978ff]/15 px-3 py-1.5 text-xs font-semibold tracking-[.11em] text-[#e6d7ff] uppercase"><Icon name="spark" size={15}/> AI-powered requirements analysis</span>
        <h2 className="mt-5 text-[clamp(2.65rem,4vw,4.35rem)] leading-[1.05] font-bold tracking-[-.065em]">Turn ideas into<br/><span className="text-[#c3a4ff]">actionable projects.</span></h2>
        <p className="mt-4 max-w-sm text-base leading-7 text-[#c8c3e0]">Clarify requirements, spot gaps early, and plan your next project with confidence.</p>
        <div className="relative mt-8 max-w-[440px] overflow-hidden rounded-2xl border border-[#7655ab]/70 bg-[#17142e] p-5 shadow-[0_15px_46px_#0c081d99]">
          <HeroArt/>
          <div className="relative flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-[#a978ff]/20 text-[#d6bfff]"><Icon name="logo"/></span><div><p className="text-sm font-semibold">Project brief</p><p className="mt-0.5 text-sm text-[#c8c3e0]">Requirements review</p></div></div>
          <div className="relative mt-4 flex flex-wrap gap-2"><span className="rounded-full bg-[#65e1b6]/15 px-2.5 py-1 text-xs font-semibold text-[#86e9c8]">✓ Scope defined</span><span className="rounded-full bg-[#a978ff]/20 px-2.5 py-1 text-xs font-semibold text-[#d6bfff]">2 items to clarify</span></div>
          <div aria-hidden="true" className="relative mt-4 h-1.5 rounded-full bg-[#392d56]"><div className="h-full w-2/3 rounded-full bg-gradient-to-r from-[#7944df] to-[#c39aff]"/></div>
        </div>
      </div>
      <p className="flex items-center gap-2.5 text-sm text-[#c8c3e0]"><Icon name="spark" size={16}/> Requirements analysis &amp; project planning</p>
    </aside>
    <section aria-labelledby="auth-heading" className="flex min-h-dvh flex-col px-5 py-6 sm:px-9 lg:px-10">
      <header className="flex items-center justify-between lg:justify-end"><div className="lg:hidden">{brand}</div><button className={iconButton} type="button" aria-label={dark?'Switch to light mode':'Switch to dark mode'} aria-pressed={!dark} onClick={toggleTheme}><Icon name={dark?'sun':'moon'}/></button></header>
      <div className="mx-auto my-auto w-full max-w-[440px] py-7 sm:py-10">
        <div className="mb-5">
          <p className="mb-2 text-xs font-semibold tracking-[.15em] text-[var(--purple)] uppercase">{recovery?'Account recovery':'Your workspace'}</p>
          <h1 ref={heading} tabIndex={-1} id="auth-heading" className="text-[clamp(1.85rem,4vw,2.4rem)] leading-tight font-bold tracking-[-.055em]">{signup?'Create your account':recovery||resetting?'Reset your password':'Welcome to BriefReady'}</h1>
          <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{signup?'Set up your workspace to turn ideas into clear project briefs.':recovery?'Enter the email address associated with your account.':resetting?'Choose a new password for your BriefReady account.':'Sign in to manage projects, review requirements, and plan your next steps.'}</p>
        </div>
        <div className={`${panel} p-4 shadow-[0_12px_28px_#05071622] sm:p-6`}>
          <form key={mode} ref={formRef} className="space-y-4" noValidate onSubmit={submit}>
            {signup&&authField('fullName','Full name','user','Your full name','text','name')}
            {!resetting&&authField('email','Email address','mail','you@example.com','email','email')}
            {!recovery&&authField('password',newPassword?'New password':'Password','lock',newPassword?'At least 8 characters':'Enter your password','password',newPassword?'new-password':'current-password')}
            {newPassword&&<><div id="strength" className="space-y-1.5"><div className="grid grid-cols-4 gap-1.5" aria-hidden="true">{[1,2,3,4].map(n=><span key={n} className={`h-1 rounded-full ${score>=n?'bg-[var(--purple)]':'bg-[var(--track)]'}`}/>)}</div><p aria-live="polite" className="text-sm text-[var(--muted)]">{password?`Password strength: ${score>=3?'Strong':score===2?'Fair':'Weak'}`:'Use at least 8 characters. A longer password is better.'}</p></div>{authField('confirm','Confirm password','lock','Re-enter your password','password','new-password')}</>}
            {mode==='login'&&<div className="flex flex-wrap items-center justify-between gap-x-2"><label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm text-[var(--muted)]"><input name="remember" type="checkbox" className="size-4 accent-[#7944df]"/>Remember me</label><button type="button" disabled={busy} className={link} onClick={()=>switchMode('recovery')}>Forgot password?</button></div>}
            <button className={`${primary} min-h-12 w-full`} type="submit" disabled={busy}>{busy?'Please wait…':signup?'Create Account':recovery?'Send reset link':resetting?'Update password':'Sign In'}<Icon name="arrow" size={17}/></button>
            {message&&<p role="status" className="rounded-lg border border-[var(--line)] bg-[var(--background)] p-3 text-sm text-[var(--muted)]">{message}</p>}
          </form>
          {!resetting&&<p className="mt-2 flex flex-wrap items-center justify-center gap-x-2 text-sm text-[var(--muted)]">{signup?'Already have an account?':recovery?'':'Don’t have an account?'}<button type="button" disabled={busy} className={link} onClick={()=>switchMode(mode==='login'?'signup':'login')}>{signup?'Sign In':recovery?'Back to Sign In':'Create Account'}</button></p>}
        </div>
      </div>
      <footer className="text-center text-sm text-[var(--muted)]">BriefReady · Requirements analysis &amp; project planning</footer>
    </section>
  </main>
}

function Dashboard({ user,dark,setDark }: {user:User;dark:boolean;setDark:(dark:boolean)=>void}) {
  const [projects,setProjects] = useState<Project[]>([])
  const [load,setLoad] = useState<'loading'|'error'|'ready'>('loading')
  const [reload,setReload] = useState(0)
  const [busy,setBusy] = useState(false)
  const writing = useRef(false)
  const [view,setView] = useState('Dashboard')
  const [sidebar,setSidebar] = useState(false)
  const [query,setQuery] = useState('')
  const [filter,setFilter] = useState('All projects')
  const [kind,setKind] = useState<number|null>(null)
  const [menu,setMenu] = useState<string|null>(null)
  const [unread,setUnread] = useState(true)
  const [modal,setModal] = useState<Modal|null>(null)
  const [notice,setNotice] = useState('')
  const name = (typeof user.user_metadata.full_name==='string' && user.user_metadata.full_name.trim().slice(0,80)) || user.email?.split('@')[0] || 'BriefReady user'
  const searchRef = useRef<HTMLInputElement>(null)
  useEffect(()=>{
    const controller=new AbortController()
    void (async()=>{
      try {
        const loaded:Project[]=[]
        const pageSize=100
        for(let offset=0;;offset+=pageSize) {
          const data=await api<ProjectRow[]>(`/projects?offset=${offset}&limit=${pageSize}`,{signal:controller.signal})
          if(controller.signal.aborted)return
          loaded.push(...data.map(unpack))
          if(data.length<pageSize)break
        }
        setProjects(loaded);setLoad('ready')
      } catch (error) {if(!controller.signal.aborted){setLoad('error');setNotice(error instanceof Error?error.message:'Unable to load projects.')}}
    })()
    return ()=>controller.abort()
  },[user.id,reload])
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase()==='k' && !modal) { event.preventDefault(); searchRef.current?.focus() }
      if(event.key==='Escape') { setMenu(null); setSidebar(false) }
    }
    window.addEventListener('keydown',handler)
    return () => window.removeEventListener('keydown',handler)
  },[modal])
  useEffect(() => { if(!notice)return; const timer=window.setTimeout(()=>setNotice(''),4000); return ()=>window.clearTimeout(timer) },[notice])
  useEffect(() => {
    if(menu===null)return
    const dismiss = (event: PointerEvent) => {
      if(event.target instanceof Element && !event.target.closest('[data-dropdown]')) setMenu(null)
    }
    document.addEventListener('pointerdown',dismiss)
    return ()=>document.removeEventListener('pointerdown',dismiss)
  },[menu])
  const open = (type: Modal['type'], id?: string) => {setNotice('');setModal({type,id});setMenu(null);setSidebar(false)}
  const go = (next: string) => {setView(next);setQuery('');setFilter('All projects');setKind(null);setMenu(null);setSidebar(false)}
  const toggleMenu = (next: string) => setMenu(menu===next?null:next)
  const sorted = [...projects].sort((a,b)=>b.created-a.created)
  const pending = sorted.find(p=>p.stage>0&&p.stage<5) || sorted.find(p=>p.stage===0)
  const findings = sorted.flatMap(p=>p.findings.map((item,i)=>({...item,project:p,index:i})))
  const liveFindings = findings.filter(f=>!f.resolved)
  const upcoming = sorted.filter(p=>p.due!==undefined&&p.stage<5).sort((a,b)=>a.due!-b.due!)
  const completed = sorted.filter(p=>p.stage===5&&p.final)
  const active = projects.find(p=>p.id===modal?.id)
  const metrics: [string, number, string, string, string][] = [
    ['Total projects',projects.length,'folder','purple','Across your workspace'],
    ['Under review',projects.filter(p=>status(p)[0]==='Under review').length,'clock','blue','In the review workflow'],
    ['Completed briefs',completed.length,'check','green','Ready to download'],
    ['Projects at risk',projects.filter(isRisk).length,'alert','red','Deadline needs attention'],
    ['Pending clarifications',liveFindings.filter(f=>f.kind===4).length,'chat','amber','Awaiting your response'],
  ]
  async function write(action:()=>Promise<void>, failure='Unable to save. Please try again.') {
    if(writing.current)return
    writing.current=true;setBusy(true)
    try {await action()} catch (error) {setNotice(error instanceof Error?error.message:failure)}
    finally {writing.current=false;setBusy(false)}
  }
  const applyRow = (row:ProjectRow) => setProjects(prev=>prev.map(p=>p.id===row.id?unpack(row):p))
  const update = (id:string, fn:(project:Project)=>Project, success?:()=>void) => write(async()=>{
    const current=projects.find(p=>p.id===id)
    if(!current)return
    const next=fn(current)
    const body:Record<string,unknown>={revision:current.revision}
    if(next.name!==current.name)body.name=next.name
    if(next.requirements!==current.requirements)body.requirements=next.requirements??''
    if(next.tasks!==current.tasks)body.tasks=next.tasks
    if(next.findings!==current.findings)body.reviewed=next.findings.flatMap((f,i)=>f.kind!==4&&f.resolved?[i]:[])
    if(next.plan_tasks!==current.plan_tasks)body.plan_tasks=next.plan_tasks
    applyRow(await api<ProjectRow>(`/projects/${id}`,{method:'PATCH',body:JSON.stringify(body)}))
    success?.()
  })
  const projectAction = (p:Project, action:string, body:Record<string,unknown>, message:string) => write(async()=>{
    const row=await api<ProjectRow>(`/projects/${p.id}/${action}`,{method:'POST',body:JSON.stringify({revision:p.revision,...body})})
    applyRow(row);setNotice(message)
  })
  const deleteProject = (p:Project) => write(async()=>{
    await api(`/projects/${p.id}?revision=${p.revision}`,{method:'DELETE'})
    setProjects(prev=>prev.filter(item=>item.id!==p.id));setModal(null);setNotice('Project deleted.')
  })
  const saveTheme = (value:boolean) => write(async()=>{
    const {error}=await supabase.auth.updateUser({data:{theme:value?'dark':'light'}})
    if(error)throw error
    setDark(value)
  },'Could not save your theme. Please try again.')
  const download = (p:Project) => write(async()=>{
    const markdown=await api<string>(`/projects/${p.id}/export`,{},true)
    const blob=new Blob([markdown],{type:'text/markdown;charset=utf-8'})
    const url=URL.createObjectURL(blob);const anchor=document.createElement('a');anchor.href=url;anchor.download=`${p.name.replace(/[^\w-]+/g,'-')}-brief.md`;anchor.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000)
    setModal(null);setNotice('Brief downloaded.')
  })
  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const title=String(data.get('title')||'').trim()
    if(!title){setNotice('Enter a project name.');return}
    await write(async()=>{
      const due=String(data.get('due')||'')
      const file=data.get('file')
      let brief=String(data.get('brief')||'').trim()
      if(file instanceof File && file.name) {
        if(!file.size || file.size>5_000_000){throw new Error('Choose a nonempty brief file of up to 5 MB.')}
        const extracted=await api<{text:string;truncated:boolean}>(`/extract?filename=${encodeURIComponent(file.name)}`,{method:'POST',body:file})
        if(extracted.truncated)throw new Error('The document exceeds 40,000 characters. Upload a shorter brief.')
        brief=extracted.text.trim()
      }
      if(brief.length>40000)throw new Error('Use a brief of up to 40,000 characters.')
      const saved=await api<ProjectRow>('/projects',{method:'POST',body:JSON.stringify({name:title,category:String(data.get('category')),due:due?new Date(`${due}T12:00:00`).getTime():null,brief})})
      setProjects(prev=>[unpack(saved),...prev]);go('My Projects');open('continue',saved.id);setNotice('Project created. Review the brief and run analysis.')
    },'Could not create the project. Please try again.')
  }
  function quick(index:number) {
    if(index===0)open('new')
    if(index===1)open('upload')
    if(index===2)pending?open('continue',pending.id):setNotice('No unfinished projects to continue.')
    if(index===3){go('AI Insights');setKind(4)}
    if(index===4)open('download')
  }
  const filtered = sorted.filter(p=>{
    const matches = `${p.name} ${p.category} ${status(p)[0]}`.toLowerCase().includes(query.trim().toLowerCase())
    return matches && (filter==='All projects'||(filter==='Projects at risk'?isRisk(p):filter==='Completed briefs'?p.stage===5:status(p)[0]===filter||p.category===filter))
  })
  const searching = Boolean(query.trim())
  const display = searching ? 'My Projects' : view
  const description = display==='My Projects'?'Organize your briefs and move projects through the review workflow.':display==='AI Insights'?'Review saved findings, clarify requirements, and prepare your briefs for approval.':display==='Timeline & Tasks'?'Track deadlines, estimated completion dates, and outstanding work.':'Manage your profile and workspace preferences.'

  function projectCard(p:Project) {
    const [label,tone]=status(p)
    const percent=p.stage*20
    return <article key={p.id} className={`${panel} min-w-0 p-4`}>
      <div className="flex items-start gap-3">
        <div className={`grid size-11 shrink-0 place-items-center rounded-[11px] ${tones[p.tone]}`}><Icon name={p.icon}/></div>
        <div className="min-w-0 flex-1 pt-px"><h3 className="text-[15px] font-semibold break-words">{p.name}</h3><p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-[var(--muted)]">{p.category}<span aria-hidden="true">·</span><span>Created {date(p.created)}</span></p></div>
        <div data-dropdown className="relative -mt-1 -mr-2"><button aria-label={`Options for ${p.name}`} aria-expanded={menu===p.id} className={iconButton} onClick={()=>toggleMenu(p.id)}><Icon name="more"/></button>
        {menu===p.id && <div className={`${panel} absolute top-11 right-0 z-20 w-36 p-1 shadow-xl`}>{(['rename','delete'] as const).map(type=><button key={type} className="block min-h-11 w-full cursor-pointer rounded px-3 text-left text-sm capitalize hover:bg-[var(--hover)]" onClick={()=>open(type,p.id)}>{type}</button>)}</div>}</div>
      </div>
      <div className="mt-3.5 flex flex-wrap items-center gap-x-3 gap-y-1"><Badge tone={tone}>{label}</Badge><span className="inline-flex items-center gap-1.5 text-sm text-[var(--muted)]"><Icon name="spark" size={14}/>{analysis(p)}</span>{p.due!==undefined&&<span className={`inline-flex items-center gap-1.5 text-sm sm:ml-auto ${isRisk(p)?'text-[var(--red)]':'text-[var(--muted)]'}`}><Icon name={isRisk(p)?'alert':'calendar'} size={14}/>{isRisk(p)?(daysLeft(p.due)<0?'Overdue · ':'At risk · '):'Due '}{date(p.due)}</span>}</div>
      <div className="mt-3 flex justify-between gap-2 text-sm"><span className="text-[var(--muted)]">Workflow progress</span><span className="font-semibold">{percent}%</span></div>
      <div className="mt-1.5"><Progress label={`${p.name} workflow progress`} value={percent} tone={p.stage===5?'green':'purple'}/></div>
      <div className="mt-2 flex flex-wrap items-center gap-x-4"><button className={link} onClick={()=>p.stage===5?download(p):open('continue',p.id)}>{p.stage===5?'Download Brief':'Continue Project'}<Icon name={p.stage===5?'download':'arrow'} size={15}/></button><button className="min-h-11 cursor-pointer text-sm font-medium text-[var(--muted)] hover:text-[var(--text)] hover:underline" onClick={()=>open('details',p.id)}>View Details</button></div>
    </article>
  }
  function deadline(p:Project) {
    const left=daysLeft(p.due!)
    return <button key={p.id} onClick={()=>open('details',p.id)} className="flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-lg text-left hover:bg-[var(--hover)]">
      <span className={`grid size-9 shrink-0 place-items-center rounded-lg ${tones[isRisk(p)?'red':'purple']}`}><Icon name="calendar" size={16}/></span>
      <span className="min-w-0 flex-1"><span className="block text-sm font-semibold break-words">{p.name}</span><span className="block text-sm text-[var(--muted)]">{date(p.due!)}</span></span>
      <span className={`shrink-0 text-xs font-semibold ${isRisk(p)?'text-[var(--red)]':'text-[var(--purple)]'}`}>{left<0?'Overdue':left===0?'Today':`In ${left}d`}</span>
    </button>
  }

  return <>
      {sidebar&&<button aria-label="Close navigation" className="fixed inset-0 z-30 bg-black/60 lg:hidden" onClick={()=>setSidebar(false)}/>}
      <aside id="workspace-navigation" aria-label="Workspace navigation" className={`${sidebar?'flex':'hidden'} fixed inset-y-0 left-0 z-40 w-[236px] flex-col overflow-y-auto border-r border-[var(--line)] bg-[var(--side)] px-4 lg:flex`}>
        <button onClick={()=>go('Dashboard')} className="flex min-h-[78px] w-full cursor-pointer items-center gap-2.5 px-2 text-left"><span className="relative grid size-9 place-items-center rounded-[10px] bg-gradient-to-br from-[#a57bff] to-[#6a39d8] text-white shadow-[0_3px_12px_#7544d855]"><Icon name="logo" size={21}/><span className="absolute top-1.5 right-1.5 size-1 rounded-full bg-white"/></span><span className="text-[21px] font-bold tracking-[-.06em]">Brief<span className="text-[var(--purple)]">Ready</span></span></button>
        <p className="mt-5 mb-3 px-3 text-xs font-semibold tracking-[.13em] text-[var(--muted)] uppercase">Workspace</p>
        <nav className="grid gap-1">{nav.map(([icon,label])=><button key={label} onClick={()=>label==='Create Project'?open('new'):go(label)} aria-current={display===label?'page':undefined} className={`relative flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-lg px-3 text-left text-sm font-medium ${display===label?'bg-[#8b5cf6]/17 text-[var(--purple)] after:absolute after:inset-y-2 after:left-0 after:w-[3px] after:rounded-full after:bg-[#a881ff]':'text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--text)]'}`}><Icon name={icon} size={18}/>{label}</button>)}</nav>
        <p className="mt-7 mb-3 px-3 text-xs font-semibold tracking-[.13em] text-[var(--muted)] uppercase">Account</p>
        {[['settings','Settings'],['logout','Sign Out']].map(([icon,label])=><button key={label} onClick={()=>label==='Settings'?go(label):open('signout')} aria-current={display===label?'page':undefined} className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 text-left text-sm font-medium ${display===label?'bg-[#8b5cf6]/17 text-[var(--purple)]':'text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--text)]'}`}><Icon name={icon} size={18}/>{label}</button>)}
        <div className="mt-auto py-5"><div className="rounded-xl border border-[var(--line)] bg-[var(--panel)] p-3"><div className="flex items-center gap-2.5"><span className={`grid size-8 shrink-0 place-items-center rounded-lg ${tones.purple}`}><Icon name="spark" size={16}/></span><div><p className="text-sm font-semibold">AI Workspace</p><p className="text-xs text-[var(--muted)]">Personal workspace</p></div></div><div className="mt-3 flex items-center gap-2 border-t border-[var(--line)] pt-3 text-xs text-[var(--green)]"><span className="size-1.5 rounded-full bg-current"/> Workspace active</div></div></div>
      </aside>
      <div className="min-w-0 lg:ml-[236px]">
        <header className="flex min-h-[69px] items-center gap-2 border-b border-[var(--line)] bg-[var(--side)] px-3 sm:gap-3 sm:px-6 xl:px-8">
          <button aria-label="Toggle navigation" aria-controls="workspace-navigation" aria-expanded={sidebar} onClick={()=>setSidebar(!sidebar)} className={`${iconButton} lg:hidden`}><Icon name="menu"/></button>
          <div className="relative mr-auto min-w-0 flex-1 sm:max-w-[330px]"><input ref={searchRef} value={query} onChange={e=>setQuery(e.target.value)} aria-label="Search projects" placeholder="Search projects..." className="h-11 w-full rounded-lg border border-[var(--line)] bg-[var(--background)] py-2 pr-2 pl-9 text-sm placeholder:text-[var(--muted)] sm:pr-14"/><span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-[var(--muted)]"><Icon name="search" size={17}/></span><span aria-hidden="true" className="pointer-events-none absolute top-2.5 right-2.5 hidden rounded border border-[var(--line)] px-1.5 text-xs leading-5 text-[var(--muted)] sm:block">⌘ K</span></div>
          <div data-dropdown className="relative"><button className={iconButton} onClick={()=>{toggleMenu('notifications');setUnread(false)}} aria-expanded={menu==='notifications'} aria-label={unread&&upcoming.some(isRisk)?'Notifications, unread alerts':'Notifications'}><Icon name="bell"/>{unread&&upcoming.some(isRisk)&&<span className="absolute top-2 right-2.5 size-2 rounded-full bg-[#a879ff] ring-2 ring-[var(--side)]"/>}</button>{menu==='notifications'&&<div className={`${panel} absolute top-12 -right-12 z-20 w-[min(290px,75vw)] p-4 shadow-xl`}><h2 className="mb-2 font-semibold">Notifications</h2>{upcoming.filter(isRisk).length?upcoming.filter(isRisk).map(deadline):<p className="text-sm text-[var(--muted)]">No deadline risk alerts.</p>}</div>}</div>
          <button className={iconButton} disabled={busy} onClick={()=>void saveTheme(!dark)} aria-label={dark?'Switch to light mode':'Switch to dark mode'} aria-pressed={!dark}><Icon name={dark?'sun':'moon'}/></button>
          <div data-dropdown className="relative border-l border-[var(--line)] pl-2 sm:pl-3"><button aria-expanded={menu==='profile'} aria-label={`Profile menu for ${name}`} className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-2.5 rounded-lg text-left hover:bg-[var(--hover)]" onClick={()=>toggleMenu('profile')}><span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#6945b5] text-xs font-bold text-white">{name.trim().split(/\s+/).slice(0,2).map(word=>word[0]).join('').toUpperCase()}</span><span className="hidden max-w-32 sm:block"><span className="block truncate text-sm font-semibold">{name}</span><span className="block text-xs text-[var(--muted)]">Workspace owner</span></span><span className="hidden text-[var(--muted)] sm:block"><Icon name="chevron" size={14}/></span></button>
          {menu==='profile'&&<div className={`${panel} absolute top-12 right-0 z-20 w-40 p-1 shadow-xl`}><button className="block min-h-11 w-full cursor-pointer rounded px-3 text-left text-sm hover:bg-[var(--hover)]" onClick={()=>go('Settings')}>Profile settings</button><button className="block min-h-11 w-full cursor-pointer rounded px-3 text-left text-sm hover:bg-[var(--hover)]" onClick={()=>open('signout')}>Sign out</button></div>}</div>
        </header>
        <main className="mx-auto max-w-[1600px] space-y-6 px-4 py-6 sm:px-6 xl:px-8">
          {load!=='ready'&&display!=='Settings' ? <div className={`${panel} p-5`} role="status">{load==='loading'?'Loading your projects…':<><p>Could not load your projects. The workspace database may still need setup.</p><button className={link} onClick={()=>{setLoad('loading');setReload(n=>n+1)}}>Try again</button></>}</div> : display==='Dashboard' ? <>
            <section className="relative isolate overflow-hidden rounded-2xl border border-[#6042a1] bg-[linear-gradient(107deg,#20153e_0%,#301c59_58%,#241343_100%)] px-5 py-6 text-white sm:px-7">
              <HeroArt/>
              <div className="relative flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0"><p className="mb-2 inline-flex items-center gap-2 rounded-full border border-[#aa83ff]/40 bg-[#a878ff]/15 px-2.5 py-1 text-xs font-semibold tracking-[.09em] text-[#e6d7ff] uppercase"><Icon name="spark" size={13}/> AI-powered workspace</p>
                  <h1 className="text-[29px] leading-tight font-bold tracking-[-.05em] break-words sm:text-[37px]">Welcome back, {name.split(' ')[0]}.</h1><p className="mt-2 max-w-lg text-sm leading-6 text-[#e1d7f6]">Here’s what’s happening with your projects and requirements today.</p></div>
                <button className={`${primary} shrink-0 shadow-[0_5px_18px_#120a2b80]`} onClick={()=>open('new')}><Icon name="plus" size={18}/> New Project</button>
              </div>
            </section>
            <section aria-label="Workspace overview" className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
              {metrics.map(([label,value,icon,tone,hint],i)=><button key={label} className={`${panel} min-w-0 cursor-pointer p-3.5 text-left hover:bg-[var(--hover)]`} onClick={()=>{if(i===4){go('AI Insights');setKind(4)}else{go('My Projects');setFilter(i===0?'All projects':label)}}}>
                <span className="flex flex-wrap items-center justify-between gap-2"><span className={`grid size-9 place-items-center rounded-[9px] ${tones[tone]}`}><Icon name={icon} size={17}/></span><IconSummary tone={tone}/></span>
                <span className="mt-2 block text-[26px] leading-none font-bold tracking-[-.04em]">{value}</span><span className="mt-1.5 block text-sm font-semibold">{label}</span><span className="mt-1 block text-sm leading-5 text-[var(--muted)]">{hint}</span>
              </button>)}
            </section>
            <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(300px,.55fr)]">
              <section className="min-w-0 space-y-3">
                <Section title="Recent Projects" subtitle="Pick up where you left off." action={<button className={`${link} shrink-0`} onClick={()=>go('My Projects')}>View all <Icon name="arrow" size={15}/></button>}/>
                {sorted.slice(0,3).map(projectCard)}{!sorted.length&&<p className={`${panel} p-4 text-sm text-[var(--muted)]`}>No projects yet. Create one to get started.</p>}
              </section>
              <div className="min-w-0 space-y-4">
                <section className={`${panel} p-4`}>
                  <Section title="AI Insights" subtitle="Requirements health at a glance" icon="spark"/>
                  <div className="my-2 divide-y divide-[var(--line)]">{kinds.map(({name:label,icon,tone},i)=><button key={label} onClick={()=>{go('AI Insights');setKind(i)}} className="flex min-h-11 w-full cursor-pointer items-center gap-2.5 text-left hover:bg-[var(--hover)]"><span className={`grid size-7 shrink-0 place-items-center rounded-md ${tones[tone]}`}><Icon name={icon} size={14}/></span><span className="flex-1 text-sm text-[var(--muted)]">{label}</span><span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${tones[tone]}`}>{liveFindings.filter(f=>f.kind===i).length}</span></button>)}</div>
                  <button className={`${secondary} w-full text-[var(--purple)]`} onClick={()=>go('AI Insights')}>View all insights <Icon name="arrow" size={15}/></button>
                </section>
                <section className={`${panel} p-4`}>
                  <Section title="Upcoming Deadlines" subtitle="Due dates and risk alerts" icon="calendar"/>
                  <div className="mt-2 divide-y divide-[var(--line)]">{[...upcoming.filter(p=>daysLeft(p.due!)>=0),...upcoming.filter(p=>daysLeft(p.due!)<0)].slice(0,3).map(deadline)}{!upcoming.length&&<p className="py-3 text-sm text-[var(--muted)]">No active deadlines.</p>}</div>
                  <button className={link} onClick={()=>go('Timeline & Tasks')}>View timeline <Icon name="arrow" size={15}/></button>
                </section>
              </div>
            </div>
            <section><Section title="Quick Actions" subtitle="Go straight to your next step."/><div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">{actions.map(([icon,label],i)=><button key={label} onClick={()=>quick(i)} className={`${panel} flex min-h-16 cursor-pointer items-center gap-2.5 px-3 py-2 text-left text-sm font-semibold hover:bg-[var(--hover)]`}><span className={`grid size-8 shrink-0 place-items-center rounded-lg ${tones.purple}`}><Icon name={icon} size={16}/></span>{label}</button>)}</div></section>
          </> : <>
            <div className="flex flex-wrap items-start justify-between gap-4"><div><h1 className="text-3xl font-bold tracking-[-.045em]">{searching?'Search results':display}</h1><p className="mt-2 text-sm text-[var(--muted)]">{searching?`Projects matching “${query}”`:description}</p></div>{display==='My Projects'&&<button className={primary} onClick={()=>open('new')}><Icon name="plus"/> New Project</button>}</div>
            {display==='My Projects' && <section className="space-y-4"><label className="flex max-w-sm items-center gap-3 text-sm font-semibold">Filter<select className={field} value={filter} onChange={event=>setFilter(event.target.value)}>{['All projects','Under review','In progress','Completed briefs','Projects at risk',...categories].map(value=><option key={value}>{value}</option>)}</select></label><div className="grid gap-4 md:grid-cols-2">{filtered.map(projectCard)}</div>{!filtered.length&&<p className={`${panel} p-5 text-sm text-[var(--muted)]`}>No projects match. Try adjusting your search or filter.</p>}</section>}
            {display==='AI Insights' && <section className="space-y-4">
              <div className={`${panel} p-5`}><Section title="Recommended next action" icon="spark"/><p className="mt-3 text-sm text-[var(--muted)]">{liveFindings.length?'Resolve open findings with your stakeholders before approving the brief. Start with contradictions and deadline risks.':'No open findings. Review projects awaiting approval or start a new draft.'}</p>{pending&&<button className={`${link} mt-1`} onClick={()=>open('continue',pending.id)}>Continue {pending.name} <Icon name="arrow" size={15}/></button>}</div>
              <label className="flex max-w-md items-center gap-3 text-sm font-semibold">Finding type<select className={field} value={kind??''} onChange={e=>setKind(e.target.value===''?null:Number(e.target.value))}><option value="">All finding types</option>{kinds.map((item,i)=><option key={item.name} value={i}>{item.name}</option>)}</select></label>
              <div className="grid gap-3 md:grid-cols-2">{findings.filter(f=>(kind===null||kind===f.kind)&&kinds[f.kind]).map(f=><article key={`${f.project.id}-${f.index}`} className={`${panel} p-4`}><Badge tone={f.resolved?'green':kinds[f.kind].tone}>{f.resolved?'Resolved':kinds[f.kind].name}</Badge><h3 className="mt-3 font-semibold">{f.project.name}</h3><p className="mt-1 text-sm text-[var(--muted)]">{f.text}</p><button className={link} onClick={()=>open('continue',f.project.id)}>Review in project <Icon name="arrow" size={15}/></button></article>)}</div>
              {!findings.some(f=>kind===null||kind===f.kind)&&<p className={`${panel} p-4 text-sm text-[var(--muted)]`}>No findings of this type.</p>}
              <div className={`${panel} p-5`}><Section title="Requirement approval"/><div className="mt-2 divide-y divide-[var(--line)]">{sorted.map(p=><div key={p.id} className="flex min-h-12 flex-wrap items-center justify-between gap-2 py-1"><button className={link} onClick={()=>open('details',p.id)}>{p.name}</button><Badge tone={p.stage===5?'green':p.stage===4?'amber':'blue'}>{p.stage===5?'Approved':p.stage===4?'Awaiting approval':'Not yet submitted'}</Badge></div>)}</div></div>
            </section>}
            {display==='Timeline & Tasks' && <section className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2"><div className={`${panel} p-5`}><Section title="Upcoming deadlines" icon="calendar"/>{upcoming.filter(p=>daysLeft(p.due!)>=0).map(deadline)}{!upcoming.some(p=>daysLeft(p.due!)>=0)&&<p className="mt-3 text-sm text-[var(--muted)]">No upcoming deadlines.</p>}</div><div className={`${panel} p-5`}><Section title="Deadline risk alerts" icon="alert"/>{upcoming.filter(isRisk).map(deadline)}{!upcoming.some(isRisk)&&<p className="mt-3 text-sm text-[var(--muted)]">No deadline risks.</p>}</div></div>
              {sorted.map(p=>{const done=p.tasks.filter(Boolean).length;return <article key={p.id} className={`${panel} p-5`}><Section title={p.name} subtitle={`${p.final?`Estimated completion ${p.final.plan.finish}`:p.stage===5?'Brief complete':'Plan not generated yet'}${p.due?` · Deadline ${date(p.due)}`:''}`} action={<Badge tone={status(p)[1]}>{status(p)[0]}</Badge>}/><div className="mt-4 grid grid-cols-3 gap-1.5 sm:grid-cols-6" aria-label="Workflow timeline">{stages.map((stage,i)=><div key={stage} aria-current={p.stage===i?'step':undefined} className="min-w-0 text-xs text-[var(--muted)]"><div className={`mb-1.5 h-1.5 rounded-full ${i<=p.stage?'bg-[var(--purple)]':'bg-[var(--track)]'}`}/>{stage}</div>)}</div><div className="mt-4 mb-2 text-sm font-semibold">{done} of {taskLabels.length} tasks complete</div><Progress label={`${p.name} task completion`} value={Math.round(done/taskLabels.length*100)}/>{taskLabels.map((label,i)=><label key={label} className="flex min-h-11 cursor-pointer flex-wrap items-center gap-2 text-sm"><input type="checkbox" checked={p.tasks[i]} onChange={()=>update(p.id,item=>({...item,tasks:item.tasks.map((checked,j)=>j===i?!checked:checked)}))} className="size-5 accent-[#7944df]"/>{label}{p.due!==undefined&&daysLeft(p.due)<0&&!p.tasks[i]&&<Badge tone="red">Overdue</Badge>}</label>)}{p.final&&<div className="mt-4"><PlanView plan={p.final.plan}/><h4 className="mt-4 text-sm font-semibold">Implementation task checklist</h4>{p.final.plan.tasks.map((task,i)=><label key={i} className="flex items-start gap-2 py-2 text-sm"><input type="checkbox" className="mt-1 accent-[#7944df]" disabled={busy} checked={Boolean(p.plan_tasks?.[i])} onChange={()=>void update(p.id,item=>({...item,plan_tasks:item.final!.plan.tasks.map((_,j)=>j===i?!item.plan_tasks?.[j]:Boolean(item.plan_tasks?.[j]))}))}/><span>{task.name}</span></label>)}</div>}</article>})}
            </section>}
            {display==='Settings' && <div className="max-w-xl space-y-4">
              <form className={`${panel} space-y-4 p-5`} onSubmit={e=>{e.preventDefault();const form=new FormData(e.currentTarget);const full_name=String(form.get('name')||'').trim();const organization=String(form.get('organization')||'').trim();if(!full_name){setNotice('Enter your full name.');return}void write(async()=>{const {error}=await supabase.auth.updateUser({data:{full_name,organization}});if(error)throw error;setNotice('Profile saved.')})}}>
                <label className="block space-y-2 text-sm font-semibold"><span>Full name</span><input name="name" className={field} defaultValue={name} autoComplete="name" required maxLength={80}/></label>
                <label className="block space-y-2 text-sm font-semibold"><span>Organization (optional)</span><input name="organization" className={field} defaultValue={typeof user.user_metadata.organization==='string'?user.user_metadata.organization:''} autoComplete="organization" maxLength={100}/></label>
                <button type="button" disabled={busy} className={secondary} aria-pressed={dark} onClick={()=>void saveTheme(!dark)}><Icon name={dark?'moon':'sun'}/> {dark?'Dark mode':'Light mode'}</button>
                <p className="text-sm text-[var(--muted)]">Your theme is saved to your account when you switch modes.</p><button type="submit" disabled={busy} className={primary}>Save profile</button>
              </form>
              <div className={`${panel} space-y-3 p-5`}><Section title="Change password" subtitle="We’ll send a secure reset link to your verified email." icon="lock"/><button className={secondary} disabled={busy||!user.email} onClick={()=>void write(async()=>{const {error}=await supabase.auth.resetPasswordForEmail(user.email!,{redirectTo:authRedirect(true)});if(error)throw error;setNotice('Check your email and open the reset link in this browser.')},'Could not send a reset link. Try again later.')}>Send password reset link</button></div>
            </div>}
          </>}
        </main>
      </div>
    {modal && <Dialog key={`${modal.type}-${modal.id}`} title={{new:'Create a new project',upload:'Upload a project brief',details:'Project details',continue:'Continue project',rename:'Rename project',delete:'Delete project?',signout:'Sign out?',download:'Download completed brief'}[modal.type]} close={()=>{if(!busy)setModal(null)}}>
      {(modal.type==='new'||modal.type==='upload')&&<form className="space-y-4" onSubmit={create}>
        <label className="block space-y-1 text-sm font-semibold"><span>Project name</span><input className={field} name="title" required maxLength={80} autoFocus placeholder="e.g. Customer Portal"/></label>
        <label className="block space-y-1 text-sm font-semibold"><span>Category</span><select className={field} name="category">{categories.map(category=><option key={category}>{category}</option>)}</select></label>
        <label className="block space-y-1 text-sm font-semibold"><span>Deadline (optional)</span><input type="date" name="due" className={field}/></label>
        {modal.type==='upload'?<label className="block space-y-1 text-sm font-semibold"><span>Brief file (TXT, MD, CSV, PDF, DOCX)</span><input type="file" accept=".txt,.md,.csv,.pdf,.docx" required name="file" className={`${field} file:mr-2 file:text-[var(--purple)]`}/></label>:<label className="block space-y-1 text-sm font-semibold"><span>Brief (optional)</span><textarea name="brief" rows={3} maxLength={40000} className={field} placeholder="Describe the project and its goals"/></label>}
        <p className="text-sm text-[var(--muted)]">Your brief is saved to your account.</p><button className={primary} disabled={busy}>Create project</button>
      </form>}
      {modal.type==='rename'&&active&&<form className="space-y-4" onSubmit={e=>{e.preventDefault();const title=String(new FormData(e.currentTarget).get('title')||'').trim();if(!title){setNotice('Enter a project name.');return}void update(active.id,p=>({...p,name:title}),()=>{setModal(null);setNotice('Project renamed.')})}}><label className="block space-y-1 text-sm font-semibold"><span>Project name</span><input name="title" className={field} required maxLength={80} defaultValue={active.name} autoFocus/></label><div className="flex flex-wrap gap-2"><button className={secondary} disabled={busy} type="button" onClick={()=>setModal(null)}>Cancel</button><button className={primary} disabled={busy}>Confirm rename</button></div></form>}
      {modal.type==='delete'&&active&&<><p className="text-sm text-[var(--muted)]">Permanently delete “{active.name}”, including its tasks and insights? This can’t be undone.</p><div className="mt-4 flex flex-wrap gap-2"><button autoFocus className={secondary} disabled={busy} onClick={()=>setModal(null)}>Cancel</button><button className={`${primary} bg-[#ab354b] hover:bg-[#92253a]`} disabled={busy} onClick={()=>void deleteProject(active)}>Delete project</button></div></>}
      {(modal.type==='details'||modal.type==='continue')&&active&&<div className="space-y-4">
        <div><h3 className="text-lg font-semibold break-words">{active.name}</h3><p className="mt-1 text-sm text-[var(--muted)]">{active.category} · Created {date(active.created)}{active.due?` · Due ${date(active.due)}`:''}</p></div>
        <div className="flex flex-wrap gap-2"><Badge tone={status(active)[1]}>{status(active)[0]}</Badge><Badge tone="blue">{analysis(active)}</Badge>{isRisk(active)&&<Badge tone="red">At risk</Badge>}</div>
        <div className="space-y-2"><p className="text-sm">Workflow stage: <strong>{stages[active.stage]}</strong></p><Progress label="Workflow progress" value={active.stage*20}/></div>
        {modal.type==='continue' ? <>
          {(!active.final)&&<form className="space-y-2" onSubmit={e=>{e.preventDefault();const requirements=String(new FormData(e.currentTarget).get('requirements')||'').trim();void update(active.id,p=>({...p,requirements}),()=>setNotice('Requirements saved. Run analysis on the updated brief.'))}}><label className="block space-y-2 text-sm font-semibold"><span>Requirements</span><textarea key={active.revision} className={field} name="requirements" rows={4} defaultValue={active.requirements??active.brief} maxLength={40000}/></label><button className={secondary} disabled={busy}>Save requirements</button></form>}
          {(!active.final)&&<button className={primary} disabled={busy||!(active.requirements??active.brief)?.trim()} onClick={()=>void projectAction(active,'analyze',{},'Analysis saved. Review the candidates below.')}><Icon name="spark" size={17}/>{busy?'Working…':active.analysis?'Run analysis again':'Run AI analysis'}</button>}
          {active.analysis&&(!active.final)&&<ReviewWorkflow key={active.id+':'+active.revision} project={active} busy={busy}
            clarify={answers=>void projectAction(active,'clarify',{answers},'Updated analysis saved. Review the results.')}
            review={reviewed=>void update(active.id,p=>({...p,findings:p.findings.map((f,i)=>f.kind===4?f:{...f,resolved:reviewed.includes(i)})}),()=>setNotice('Finding review saved.'))}
            finalize={body=>void projectAction(active,'finalize',body,'Final brief and schedule saved.')}/>}
          {active.final&&<PlanView plan={active.final.plan}/>}
          {active.final&&<button className={primary} disabled={busy} onClick={()=>download(active)}><Icon name="download" size={17}/> Download brief</button>}
        </> : <>{(active.completedBrief??active.requirements??active.brief)&&<p className="max-h-40 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-[var(--background)] p-3 text-sm text-[var(--muted)]">{active.completedBrief??active.requirements??active.brief}</p>}{active.final?<><PlanView plan={active.final.plan}/><button className={primary} disabled={busy} onClick={()=>download(active)}><Icon name="download" size={17}/> Download brief</button></>:<button className={primary} onClick={()=>open('continue',active.id)}>Continue project</button>}</>}
      </div>}
      {modal.type==='download' && (completed.length?<div className="divide-y divide-[var(--line)]">{completed.map(p=><button key={p.id} className={`${link} w-full justify-between text-left`} onClick={()=>download(p)}>{p.name}<Icon name="download" size={17}/></button>)}</div>:<p className="text-sm text-[var(--muted)]">Complete a project to download its brief.</p>)}
      {modal.type==='signout'&&<><p className="text-sm text-[var(--muted)]">You’ll return to the sign-in page. Saved projects will be here when you come back.</p><div className="mt-4 flex gap-2"><button autoFocus className={secondary} disabled={busy} onClick={()=>setModal(null)}>Cancel</button><button className={primary} disabled={busy} onClick={()=>void write(async()=>{const {error}=await supabase.auth.signOut({scope:'local'});if(error)throw error},'Could not sign out. Please try again.')}>Sign out</button></div></>}
      {notice&&<p role="status" className="mt-4 text-sm text-[var(--purple)]">{notice}</p>}
    </Dialog>}
    {!modal&&notice&&<div role="status" className={`${panel} fixed right-4 bottom-4 z-50 max-w-[calc(100%-2rem)] px-4 py-3 text-sm shadow-xl`}>{notice}</div>}
  </>
}

function IconSummary({tone}:{tone:string}) {
  return <svg aria-hidden="true" viewBox="0 0 32 16" width="29" height="15" className="opacity-50" style={{color:colorVars[tone]}}><path d="M1 14l6-5 5 2 6-6 5 3 8-7" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
}

function PlanView({plan}: {plan:Plan}) {
  return <section className="space-y-3 rounded-xl border border-[var(--line)] p-4">
    <h3 className="font-semibold">Implementation plan</h3>
    <div className="grid grid-cols-2 gap-2 text-sm"><div><span className="text-[var(--muted)]">Estimated effort</span><p className="text-lg font-bold">{plan.hours} h</p></div><div><span className="text-[var(--muted)]">Estimated cost</span><p className="text-lg font-bold">{new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(plan.cost)}</p></div><div><span className="text-[var(--muted)]">Estimated finish</span><p className="font-semibold">{plan.finish}</p></div><div><span className="text-[var(--muted)]">Deadline risk</span><p><Badge tone={plan.risk?'red':'green'}>{plan.risk?'At risk':'Not flagged'}</Badge></p></div></div>
    <div className="divide-y divide-[var(--line)]">{plan.tasks.map((t,i)=><div key={i} className="py-2 text-sm"><p className="font-medium">{t.name}</p><p className="text-[var(--muted)]">{t.start} – {t.end} · {t.hours}h</p></div>)}</div>
    <p className="text-xs text-[var(--muted)]">{plan.assumptions}</p>
  </section>
}

function ReviewWorkflow({project,busy,clarify,review,finalize}: {
  project:Project;busy:boolean;clarify:(answers:Record<string,string>)=>void;review:(indices:number[])=>void;finalize:(body:Record<string,unknown>)=>void
}) {
  const result=project.analysis!
  const [selected,setSelected]=useState<string[]>([])
  const [suggestions,setSuggestions]=useState<string[]>([])
  const [reviewed,setReviewed]=useState<number[]>(()=>project.findings.flatMap((f,i)=>f.resolved&&f.kind!==4?[i]:[]))
  const due=project.due?new Date(project.due):null
  const defaultDate=due?`${due.getFullYear()}-${String(due.getMonth()+1).padStart(2,'0')}-${String(due.getDate()).padStart(2,'0')}`:''
  const toggle=(items:string[],value:string)=>items.includes(value)?items.filter(x=>x!==value):[...items,value]
  return <section className="space-y-4 border-t border-[var(--line)] pt-4">
    <div><h3 className="text-lg font-bold">Review analysis</h3><p className="text-xs text-[var(--muted)]">{result.method}</p></div>
    {project.findings.some(f=>f.kind!==4)&&<div className="space-y-2"><h4 className="font-semibold">Findings to review</h4>{project.findings.map((f,i)=>f.kind===4?null:<label key={i} className="flex items-start gap-2 rounded-lg border border-[var(--line)] p-3 text-sm"><input type="checkbox" className="mt-1 accent-[#7944df]" checked={reviewed.includes(i)} onChange={()=>setReviewed(v=>v.includes(i)?v.filter(x=>x!==i):[...v,i])}/><span><span className="font-semibold block">{kinds[f.kind]?.name??'Review item'}</span>{f.text}</span></label>)}<button className={secondary} disabled={busy} onClick={()=>review(reviewed)}>Save reviewed findings</button></div>}
    {result.gaps.length>0&&<form className="space-y-2" onSubmit={e=>{e.preventDefault();const values=new FormData(e.currentTarget);const answers=Object.fromEntries(result.gaps.map(q=>[q.id,String(values.get(q.id)||'').trim()]).filter(([,v])=>v));clarify(answers)}}><h4 className="font-semibold">Clarification questions</h4>{result.gaps.map(q=><label key={q.id} className="block space-y-1 text-sm"><span>{q.question}</span><textarea name={q.id} className={field} rows={2} maxLength={2000} placeholder="Enter your answer"/></label>)}<button className={secondary} disabled={busy}>Save answers &amp; reanalyze</button></form>}
    {Object.keys(project.answers??{}).length>0&&<div className="rounded-lg bg-[var(--background)] p-3 text-sm"><h4 className="font-semibold">Saved clarifications</h4>{Object.entries(project.answers??{}).map(([k,v])=><p key={k} className="mt-1 break-words"><strong>{k}:</strong> {v}</p>)}</div>}
    <form className="space-y-3" onSubmit={e=>{e.preventDefault();const data=new FormData(e.currentTarget);finalize({requirement_ids:selected,suggestion_ids:suggestions,deadline:String(data.get('deadline')||'')||null,team_size:Number(data.get('team')),hourly_rate:Number(data.get('rate'))})}}>
      <h4 className="font-semibold">Approve candidate requirements</h4>
      {!result.requirements.length&&<p className="text-sm text-[var(--amber)]">No candidates found. Add clearer requirements and run analysis again.</p>}
      {result.requirements.map(r=><label key={r.id} className="flex gap-2 rounded-lg border border-[var(--line)] p-3 text-sm"><input type="checkbox" className="mt-1 accent-[#7944df]" checked={selected.includes(r.id)} onChange={()=>setSelected(v=>toggle(v,r.id))}/><span className="min-w-0"><span className="font-semibold block">{r.title}</span><span className="text-xs text-[var(--purple)]">{r.type} · Source {r.source}</span><span className="block mt-1 break-words text-[var(--muted)]">{r.evidence}</span></span></label>)}
      <h4 className="font-semibold">Optional improvements</h4>
      {result.suggestions.map(r=><label key={r.id} className="flex gap-2 rounded-lg border border-[var(--line)] p-3 text-sm"><input type="checkbox" className="mt-1 accent-[#7944df]" checked={suggestions.includes(r.id)} onChange={()=>setSuggestions(v=>toggle(v,r.id))}/><span><strong>{r.title}</strong><span className="block text-[var(--muted)]">{r.reason}</span></span></label>)}
      <div className="grid gap-2 sm:grid-cols-2"><label className="text-sm">Deadline<input name="deadline" type="date" defaultValue={defaultDate} className={field}/></label><label className="text-sm">Team size<input name="team" type="number" min={1} max={20} defaultValue={2} required className={field}/></label><label className="text-sm">Hourly rate (INR)<input name="rate" type="number" min={0} max={100000} step="0.01" defaultValue={500} required className={field}/></label></div>
      <p className="text-sm text-[var(--muted)]">Unanswered questions and review warnings remain visible in the final brief. Cost and timeline are estimates.</p>
      <button className={primary} disabled={busy||!selected.length}>Approve &amp; generate plan</button>
    </form>
  </section>
}
