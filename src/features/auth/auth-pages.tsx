import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowUpRight, Eye, EyeOff, LoaderCircle } from 'lucide-react'
import { z } from 'zod'
import { ButtonLink } from '../../components/ui/button'
import { AppShell } from '../../components/shared/app-shell'
import { useAuth } from './auth-provider'
import { supabase } from '../../lib/supabase/client'

const emailSchema = z.email('Enter a valid email address.')
const loginSchema = z.object({ email: emailSchema, password: z.string().min(1, 'Enter your password.') })
const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name.'),
  displayName: z.string().trim().min(2, 'Enter a display name.'),
  email: emailSchema,
  password: z.string().min(8, 'Use at least 8 characters.'),
  confirmPassword: z.string(),
  instrumentRole: z.string().min(1, 'Choose an instrument or ministry role.'),
}).refine((value) => value.password === value.confirmPassword, { path: ['confirmPassword'], message: 'Passwords do not match.' })
const passwordSchema = z.object({ password: z.string().min(8, 'Use at least 8 characters.'), confirmPassword: z.string() })
  .refine((value) => value.password === value.confirmPassword, { path: ['confirmPassword'], message: 'Passwords do not match.' })

const instruments = ['Lead Guitarist','Rhythm Guitarist','Bass Guitarist','Drummer','Keyboardist','Pianist','Lead Vocalist','Backing Vocalist','Worship Leader','Music Director','Sound Engineer','Other']

function AuthFrame({ children, eyebrow = 'YOUR TEAM, IN STEP' }: { children: ReactNode; eyebrow?: string }) {
  return <AppShell><main className="auth-layout"><aside className="auth-aside"><Link className="brand" to="/"><span className="brand-mark">d.</span><span>DUYOG</span></Link><div className="auth-aside-copy"><span className="auth-aside-eyebrow">{eyebrow}</span><h2>Make room<br />for the <em>moment.</em></h2><p>Lyrics, chords, and your whole team moving together.</p></div><span className="auth-aside-footer">DUYOG · DUYOG SA PAGDAYEG</span></aside><section className="auth-main"><div className="auth-form-wrap">{children}</div></section></main></AppShell>
}

function AuthHeading({ eyebrow, title, children }: { eyebrow: string; title: string; children: ReactNode }) {
  return <header className="auth-heading"><span className="eyebrow"><span className="eyebrow-dot" />{eyebrow}</span><h1>{title}</h1><p>{children}</p></header>
}

function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return <label className={`form-field ${error ? 'has-error' : ''}`}><span>{label}</span>{children}{error && <small className="field-error">{error}</small>}</label>
}

function PasswordInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  const [visible, setVisible] = useState(false)
  return <span className="password-wrap"><input {...props} type={visible ? 'text' : 'password'} /><button type="button" className="password-toggle" onClick={() => setVisible(!visible)} aria-label={visible ? 'Hide password' : 'Show password'}>{visible ? <EyeOff size={16} /> : <Eye size={16} />}</button></span>
}

function AuthNotice({ kind, children }: { kind: 'error' | 'success' | 'info'; children: ReactNode }) {
  return <div className={`auth-notice notice-${kind}`} role={kind === 'error' ? 'alert' : 'status'}>{children}</div>
}

function getNextPath(searchParams: URLSearchParams) {
  const next = searchParams.get('next')
  return next?.startsWith('/') && !next.startsWith('//') ? next : '/dashboard'
}

export function LoginPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const next = getNextPath(searchParams)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError('')
    const parsed = loginSchema.safeParse({ email, password })
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? 'Check your details and try again.'); return }
    if (!supabase) { setError('Add your Supabase URL and anon key to .env, then restart the app.'); return }
    setPending(true)
    const { error: authError } = await supabase.auth.signInWithPassword(parsed.data)
    setPending(false)
    if (authError) { setError(authError.message); return }
    navigate(next, { replace: true })
  }

  return <AuthFrame><section className="login-card"><Link className="login-card-brand" to="/" aria-label="DUYOG home"><img src="/icon.svg" alt="" aria-hidden="true" /><span>DUYOG</span></Link><Link className="auth-back" to="/"><ArrowLeft size={15} /> Home</Link><AuthHeading eyebrow="WELCOME BACK" title="Good to have you back.">Sign in to pick up where your team left off.</AuthHeading><form className="auth-form" onSubmit={submit} noValidate><Field label="Email address"><input autoComplete="email" inputMode="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></Field><Field label="Password"><PasswordInput autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Your password" /></Field><div className="form-row-end"><Link to={`/forgot-password${searchParams.get('next') ? `?next=${encodeURIComponent(next)}` : ''}`}>Forgot password?</Link></div>{error && <AuthNotice kind="error">{error}</AuthNotice>}<button className="button button-primary auth-submit" disabled={pending}>{pending ? <LoaderCircle className="spin" size={16} /> : null} Sign in <ArrowUpRight size={16} /></button><p className="auth-legal">By signing in, you agree to our <Link to="/terms"><strong>Terms and Conditions</strong></Link> and <Link to="/privacy"><strong>Data Privacy Policy</strong></Link>.</p></form><p className="auth-switch">New to Duyog? <Link to={`/register${searchParams.get('next') ? `?next=${encodeURIComponent(next)}` : ''}`}>Create an account</Link></p></section></AuthFrame>
}

export function RegisterPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const next = getNextPath(searchParams)
  const [values, setValues] = useState({ fullName: '', displayName: '', email: '', password: '', confirmPassword: '', instrumentRole: '' })
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [needsEmail, setNeedsEmail] = useState(false)
  function change(field: keyof typeof values, value: string) { setValues((current) => ({ ...current, [field]: value })) }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError('')
    const parsed = registerSchema.safeParse(values)
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? 'Check your details and try again.'); return }
    if (!supabase) { setError('Add your Supabase URL and anon key to .env, then restart the app.'); return }
    setPending(true)
    const { data, error: authError } = await supabase.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: { emailRedirectTo: `${window.location.origin}/verify-email${searchParams.get('next') ? `?next=${encodeURIComponent(next)}` : ''}`, data: { full_name: parsed.data.fullName, display_name: parsed.data.displayName, instrument_role: parsed.data.instrumentRole } },
    })
    setPending(false)
    if (authError) { setError(authError.message); return }
    if (data.session) navigate(next, { replace: true })
    else setNeedsEmail(true)
  }

  if (needsEmail) return <AuthFrame eyebrow="ONE LAST STEP"><div className="auth-back"><ArrowLeft size={15} /> ACCOUNT CREATED</div><AuthHeading eyebrow="CHECK YOUR INBOX" title="Verify your email.">We sent a confirmation link to <strong>{values.email}</strong>. Open it to finish creating your Duyog account.</AuthHeading><AuthNotice kind="info">After confirming, return here and sign in. Your invitation link will still be waiting.</AuthNotice><ButtonLink to={`/login${searchParams.get('next') ? `?next=${encodeURIComponent(next)}` : ''}`} size="lg">Continue to sign in</ButtonLink></AuthFrame>

  return <AuthFrame eyebrow="MAKE MUSIC TOGETHER"><section className="login-card register-card"><Link className="login-card-brand" to="/" aria-label="DUYOG home"><img src="/icon.svg" alt="" aria-hidden="true" /><span>DUYOG</span></Link><Link className="auth-back" to="/"><ArrowLeft size={15} /> Home</Link><AuthHeading eyebrow="YOUR TEAM STARTS HERE" title="Create your account.">Join your team with a profile that feels like you.</AuthHeading><form className="auth-form register-form" onSubmit={submit} noValidate><div className="form-grid"><Field label="Full name"><input autoComplete="name" value={values.fullName} onChange={(event) => change('fullName', event.target.value)} placeholder="Your full name" /></Field><Field label="Display name"><input autoComplete="nickname" value={values.displayName} onChange={(event) => change('displayName', event.target.value)} placeholder="Name your team sees" /></Field></div><Field label="Email address"><input autoComplete="email" inputMode="email" type="email" value={values.email} onChange={(event) => change('email', event.target.value)} placeholder="you@example.com" /></Field><Field label="Instrument or ministry role"><select value={values.instrumentRole} onChange={(event) => change('instrumentRole', event.target.value)}><option value="">Choose your role</option>{instruments.map((instrument) => <option key={instrument} value={instrument}>{instrument}</option>)}</select></Field><div className="form-grid"><Field label="Password"><PasswordInput autoComplete="new-password" value={values.password} onChange={(event) => change('password', event.target.value)} placeholder="At least 8 characters" /></Field><Field label="Confirm password"><PasswordInput autoComplete="new-password" value={values.confirmPassword} onChange={(event) => change('confirmPassword', event.target.value)} placeholder="Enter it again" /></Field></div>{error && <AuthNotice kind="error">{error}</AuthNotice>}<button className="button button-primary auth-submit" disabled={pending}>{pending ? <LoaderCircle className="spin" size={16} /> : null} Create account <ArrowUpRight size={16} /></button><p className="auth-legal">By creating an account, you agree to our <Link to="/terms"><strong>Terms and Conditions</strong></Link> and <Link to="/privacy"><strong>Data Privacy Policy</strong></Link>.</p></form><p className="auth-switch">Already have an account? <Link to={`/login${searchParams.get('next') ? `?next=${encodeURIComponent(next)}` : ''}`}>Sign in</Link></p></section></AuthFrame>
}

export function ForgotPasswordPage() {
  const [searchParams] = useSearchParams()
  const next = getNextPath(searchParams)
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setMessage(''); setError('')
    const parsed = emailSchema.safeParse(email)
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? 'Enter a valid email address.'); return }
    if (!supabase) { setError('Add your Supabase URL and anon key to .env, then restart the app.'); return }
    setPending(true)
    const { error: authError } = await supabase.auth.resetPasswordForEmail(parsed.data, { redirectTo: `${window.location.origin}/reset-password${searchParams.get('next') ? `?next=${encodeURIComponent(next)}` : ''}` })
    setPending(false)
    if (authError) setError(authError.message)
    else setMessage('If an account exists for this email, a password reset link is on its way.')
  }
  return <AuthFrame><Link className="auth-back" to={`/login${searchParams.get('next') ? `?next=${encodeURIComponent(next)}` : ''}`}><ArrowLeft size={15} /> Sign in</Link><AuthHeading eyebrow="ACCOUNT RECOVERY" title="Let’s get you back in.">Enter your account email and we’ll send a password reset link.</AuthHeading><form className="auth-form" onSubmit={submit} noValidate><Field label="Email address"><input autoComplete="email" inputMode="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></Field>{error && <AuthNotice kind="error">{error}</AuthNotice>}{message && <AuthNotice kind="success">{message}</AuthNotice>}<button className="button button-primary auth-submit" disabled={pending}>{pending && <LoaderCircle className="spin" size={16} />} Send reset link <ArrowUpRight size={16} /></button></form></AuthFrame>
}

export function ResetPasswordPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const next = getNextPath(searchParams)
  const { user, loading } = useAuth()
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setMessage(''); setError('')
    const parsed = passwordSchema.safeParse({ password, confirmPassword })
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? 'Check your password and try again.'); return }
    if (!supabase) { setError('Add your Supabase URL and anon key to .env, then restart the app.'); return }
    setPending(true)
    const { error: authError } = await supabase.auth.updateUser({ password: parsed.data.password })
    setPending(false)
    if (authError) setError(authError.message)
    else { setMessage('Your password has been updated.'); window.setTimeout(() => navigate(next, { replace: true }), 900) }
  }
  return <AuthFrame><Link className="auth-back" to="/login"><ArrowLeft size={15} /> Sign in</Link><AuthHeading eyebrow="PASSWORD RESET" title="Choose a new password.">{loading ? 'Checking your reset link…' : user ? 'Use at least 8 characters for your new password.' : 'Open the latest reset link from your inbox to continue.'}</AuthHeading>{user ? <form className="auth-form" onSubmit={submit} noValidate><Field label="New password"><PasswordInput autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" /></Field><Field label="Confirm new password"><PasswordInput autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Enter it again" /></Field>{error && <AuthNotice kind="error">{error}</AuthNotice>}{message && <AuthNotice kind="success">{message}</AuthNotice>}<button className="button button-primary auth-submit" disabled={pending}>{pending && <LoaderCircle className="spin" size={16} />} Update password <ArrowUpRight size={16} /></button></form> : !loading ? <AuthNotice kind="error">This password reset session is missing or expired. Request a new link to continue.</AuthNotice> : null}</AuthFrame>
}

export function VerifyEmailPage() {
  const { user, loading } = useAuth()
  const [searchParams] = useSearchParams()
  const next = getNextPath(searchParams)
  const confirmed = Boolean(user || searchParams.has('code') || searchParams.has('token_hash'))
  return <AuthFrame eyebrow="EMAIL CONFIRMATION"><div className="auth-back"><ArrowLeft size={15} /> DUYOG ACCOUNT</div><AuthHeading eyebrow={loading ? 'CHECKING LINK' : confirmed ? 'EMAIL VERIFIED' : 'CHECK YOUR INBOX'} title={loading ? 'One moment.' : confirmed ? 'You’re all set.' : 'Verify your email.'}>{loading ? 'We’re checking your confirmation link.' : confirmed ? 'Your email address is confirmed. Sign in to continue to your Duyog workspace.' : 'Open the confirmation link we sent after registration, then return to sign in.'}</AuthHeading><ButtonLink to={`/login${searchParams.get('next') ? `?next=${encodeURIComponent(next)}` : ''}`} size="lg">Continue to sign in <ArrowUpRight size={16} /></ButtonLink></AuthFrame>
}

