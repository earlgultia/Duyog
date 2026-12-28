import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowUpRight, BadgeCheck, Eye, EyeOff, LoaderCircle } from 'lucide-react'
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
  const [googlePending, setGooglePending] = useState(false)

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

  async function continueWithGoogle() {
    setError('')
    if (!supabase) { setError('Add your Supabase URL and anon key to .env, then restart the app.'); return }
    setGooglePending(true)
    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
    })
    if (oauthError) { setGooglePending(false); setError(oauthError.message) }
  }

  return <AuthFrame><section className="login-card"><Link className="login-card-brand" to="/" aria-label="DUYOG home"><img src="/icon.svg" alt="" aria-hidden="true" /><span>DUYOG</span></Link><Link className="auth-back" to="/"><ArrowLeft size={15} /> Home</Link><AuthHeading eyebrow="WELCOME BACK" title="Good to have you back.">Sign in to pick up where your team left off.</AuthHeading><form className="auth-form" onSubmit={submit} noValidate><Field label="Email address"><input autoComplete="email" inputMode="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></Field><Field label="Password"><PasswordInput autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Your password" /></Field><div className="form-row-end"><Link to={`/forgot-password${searchParams.get('next') ? `?next=${encodeURIComponent(next)}` : ''}`}>Forgot password?</Link></div>{error && <AuthNotice kind="error">{error}</AuthNotice>}<button className="button button-primary auth-submit" disabled={pending || googlePending}>{pending ? <LoaderCircle className="spin" size={16} /> : null} Sign in <ArrowUpRight size={16} /></button><p className="auth-legal">By signing in, you agree to our <Link to="/terms"><strong>Terms and Conditions</strong></Link> and <Link to="/privacy"><strong>Data Privacy Policy</strong></Link>.</p></form><div className="oauth-divider"><span>OR</span></div><button className="button button-google" onClick={() => void continueWithGoogle()} disabled={pending || googlePending}>{googlePending ? <LoaderCircle className="spin" size={17} /> : <GoogleMark />} Continue with Google</button><p className="auth-switch">New to Duyog? <Link to={`/register${searchParams.get('next') ? `?next=${encodeURIComponent(next)}` : ''}`}>Create an account</Link></p></section></AuthFrame>
}

function GoogleMark() {
  return <svg aria-hidden="true" viewBox="0 0 48 48" width="18" height="18"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.89 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z" transform="translate(0 4)"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.73 7.18l7.28 5.65c4.25-3.92 6.69-9.7 6.69-17.3Z"/><path fill="#FBBC05" d="M10.53 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.28-3.13.78-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.87.93 7.54 2.56 10.78l7.97-6.19Z" transform="translate(0 4)"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.91-5.78l-7.28-5.65c-2.02 1.35-4.61 2.16-8.63 2.16-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z" transform="translate(0 -4)"/></svg>
}

export function OAuthCallbackPage() {
  const { user, loading } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [error, setError] = useState('')
  const next = getNextPath(searchParams)
  useEffect(() => {
    const providerError = searchParams.get('error_description') || searchParams.get('error')
    if (providerError) { setError(providerError); return }
    if (loading) return
    if (user) navigate(next, { replace: true })
    else setError('Google sign-in did not finish. Please try again.')
  }, [loading, navigate, next, searchParams, user])
  return <AuthFrame eyebrow="GOOGLE SIGN-IN"><section className="login-card oauth-callback-card"><Link className="login-card-brand" to="/" aria-label="DUYOG home"><img src="/icon.svg" alt="" aria-hidden="true" /><span>DUYOG</span></Link><div className="song-loading">{error ? null : <LoaderCircle className="spin" size={18} />}{error ? 'Sign-in needs another try.' : 'Completing Google sign-in…'}</div>{error && <><AuthNotice kind="error">{error}</AuthNotice><ButtonLink to="/login" size="lg">Back to login</ButtonLink></>}</section></AuthFrame>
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

  if (needsEmail) return <AuthFrame eyebrow="ONE LAST STEP"><div className="auth-back"><ArrowLeft size={15} /> ACCOUNT CREATED</div><AuthHeading eyebrow="CHECK YOUR INBOX" title="Verify your email.">We sent a confirmation link to <strong>{values.email}</strong>. Open it to finish creating your Duyog account.</AuthHeading><div className="email-confirmation-next-step"><AuthNotice kind="info">After confirming, return here and sign in. Your invitation link will still be waiting.</AuthNotice><ButtonLink className="email-confirmation-login" to={`/login${searchParams.get('next') ? `?next=${encodeURIComponent(next)}` : ''}`} size="lg">Continue to sign in</ButtonLink></div></AuthFrame>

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
  const [status, setStatus] = useState<'checking' | 'success' | 'error' | 'instruction'>('checking')
  const [error, setError] = useState('')
  const completedCallback = useRef('')
  const currentUser = useRef(user)
  currentUser.current = user
  useEffect(() => {
    let alive = true
    const tokenHash = searchParams.get('token_hash')
    const otpType = searchParams.get('type')
    const code = searchParams.get('code')
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''))
    const accessToken = hashParams.get('access_token')
    const callbackKey = tokenHash || code || accessToken || ''
    const isOtpType = otpType === 'signup' || otpType === 'email'

    if (!callbackKey) {
      setStatus('instruction')
      return () => { alive = false }
    }
    if (!tokenHash && loading) return () => { alive = false }
    if (completedCallback.current === callbackKey) return () => { alive = false }
    completedCallback.current = callbackKey

    async function finishConfirmation() {
      if (!supabase) { setError('Email confirmation is unavailable until Supabase is configured.'); setStatus('error'); return }
      if (tokenHash) {
        if (!isOtpType) { setError('This confirmation link has an unsupported type. Request a new email and try again.'); setStatus('error'); return }
        const { error: verifyError } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: otpType as 'signup' | 'email' })
        if (verifyError) { if (alive) { setError(verifyError.message); setStatus('error') }; return }
      } else if (!currentUser.current) {
        if (alive) { setError('This confirmation link is invalid or has expired. Request a new confirmation email and try again.'); setStatus('error') }
        return
      }
      await supabase.auth.signOut({ scope: 'local' }).catch(() => {})
      if (alive) setStatus('success')
    }

    void finishConfirmation()
    return () => { alive = false }
  }, [loading, searchParams])
  const confetti = Array.from({ length: 32 }, (_, index) => {
    const angle = ((index * 137.5) % 360) * Math.PI / 180
    const distance = 86 + (index % 5) * 16
    return <i className="signup-confetti-bit" key={index} style={{ '--x': `${Math.cos(angle) * distance}px`, '--y': `${Math.sin(angle) * distance}px`, '--spin': `${180 + (index % 4) * 90}deg`, '--delay': `${index % 7 * 18}ms` } as CSSProperties} />
  })
  const success = status === 'success'
  return <AuthFrame eyebrow="EMAIL CONFIRMATION"><section className="login-card signup-confirmation-card">{success && <div className="signup-confetti" aria-hidden="true">{confetti}</div>}<Link className="login-card-brand" to="/" aria-label="DUYOG home"><img src="/icon.svg" alt="" aria-hidden="true" /><span>DUYOG</span></Link><div className={`signup-confirmation-mark ${success ? 'confirmation-success' : ''}`}>{status === 'checking' ? <LoaderCircle className="spin" size={25} /> : <BadgeCheck size={27} />}</div><AuthHeading eyebrow={status === 'checking' ? 'CHECKING YOUR EMAIL' : success ? 'EMAIL CONFIRMED' : status === 'error' ? 'CONFIRMATION ISSUE' : 'EMAIL CONFIRMATION'} title={status === 'checking' ? 'One moment.' : success ? 'Thank you for signing up to Duyog!' : status === 'error' ? 'We couldn’t confirm your email.' : 'Check your email to confirm.'}>{status === 'checking' ? 'We’re verifying your confirmation link.' : success ? 'Your email is confirmed. You may now close this page and log in to your Duyog app.' : status === 'error' ? error : 'Open the confirmation link sent to your Gmail account to finish signing up.'}</AuthHeading>{success ? <ButtonLink className="signup-confirmation-login" to="/login" size="lg">Go to login <ArrowUpRight size={16} /></ButtonLink> : status === 'error' ? <ButtonLink to="/login" variant="secondary">Back to login</ButtonLink> : status === 'instruction' ? <ButtonLink to="/login" variant="secondary">Back to login</ButtonLink> : <div className="song-loading"><LoaderCircle className="spin" size={16} /> Confirming account…</div>}</section></AuthFrame>
}

