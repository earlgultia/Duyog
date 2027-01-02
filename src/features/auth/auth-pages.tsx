import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowUpRight, AudioLines, BadgeCheck, Eye, EyeOff, Music2 } from 'lucide-react'
import { LoadingEqualizer as LoaderCircle } from '../../components/ui/loading-equalizer'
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

function isStandalonePwa() {
  return window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
}

function AuthFrame({ children, eyebrow = 'YOUR TEAM, IN STEP' }: { children: ReactNode; eyebrow?: string }) {
  return <AppShell><main className="auth-layout"><aside className="auth-aside"><Link className="brand" to="/"><img className="app-brand-icon" src="/praisely-app-icon-v5-512.png" alt="" aria-hidden="true" /><span>PRAISELY</span></Link><div className="auth-aside-copy"><span className="auth-aside-eyebrow">{eyebrow}</span><h2>Make room<br />for the <em>moment.</em></h2><p>Lyrics, chords, and your whole team moving together.</p></div><span className="auth-aside-footer">PRAISELY · WORSHIP TOGETHER</span></aside><section className="auth-main"><div className="auth-form-wrap">{children}</div></section></main></AppShell>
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

function authErrorMessage(error: unknown, fallback: string) {
  const detail = typeof error === 'string' ? error : error instanceof Error ? error.message : ''
  const status = typeof error === 'object' && error !== null && 'status' in error ? Number((error as { status?: unknown }).status) : 0
  const code = typeof error === 'object' && error !== null && 'code' in error ? String((error as { code?: unknown }).code ?? '') : ''
  if (status === 429 || code === 'over_request_rate_limit' || /rate.?limit|too many requests|\b429\b/i.test(detail)) {
    return 'Praisely received too many account requests at once. Wait a moment and try again. If this continues, the account administrator may need to review Supabase Auth rate limits.'
  }
  return detail || fallback
}

export function LoginPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const next = getNextPath(searchParams)
  const { user, loading: authLoading } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [googlePending, setGooglePending] = useState(false)
  const [needsConfirmation, setNeedsConfirmation] = useState(false)
  const [resendingConfirmation, setResendingConfirmation] = useState(false)
  const [confirmationMessage, setConfirmationMessage] = useState('')
  const [confirmationError, setConfirmationError] = useState('')

  useEffect(() => {
    if (!pending && !authLoading && user) navigate(next, { replace: true })
  }, [authLoading, navigate, next, pending, user])

  useEffect(() => {
    const providerError = searchParams.get('error_description') || searchParams.get('error')
    if (providerError) setError(providerError)
  }, [searchParams])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError('')
    const parsed = loginSchema.safeParse({ email, password })
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? 'Check your details and try again.'); return }
    if (!supabase) { setError('Add your Supabase URL and anon key to .env, then restart the app.'); return }
    const portalStartedAt = Date.now()
    const portalMinimumDuration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1550
    let signedIn = false
    setPending(true)
    try {
      const { error: authError } = await supabase.auth.signInWithPassword(parsed.data)
      if (authError) {
        const emailNotConfirmed = authError.code === 'email_not_confirmed' || authError.message.toLowerCase().includes('email not confirmed')
        setNeedsConfirmation(emailNotConfirmed)
        setError(emailNotConfirmed
          ? 'Confirm your email before signing in. You can request a fresh link below.'
          : authErrorMessage(authError, 'Could not sign in. Check your details and try again.'))
        return
      }
      signedIn = true
    } catch (loginError) {
      setError(authErrorMessage(loginError, 'Could not sign in. Check your connection and try again.'))
    } finally {
      const portalTimeRemaining = portalMinimumDuration - (Date.now() - portalStartedAt)
      if (portalTimeRemaining > 0) await new Promise((resolve) => window.setTimeout(resolve, portalTimeRemaining))
      setPending(false)
    }
    if (signedIn) navigate(next, { replace: true })
  }

  async function resendConfirmation() {
    const parsed = emailSchema.safeParse(email)
    if (!parsed.success) { setConfirmationError('Enter the email address used to create your account.'); return }
    if (!supabase || resendingConfirmation) return
    setResendingConfirmation(true); setConfirmationMessage(''); setConfirmationError('')
    try {
      const { error: resendError } = await supabase.auth.resend({
        type: 'signup',
        email: parsed.data,
        options: { emailRedirectTo: `${window.location.origin}/verify-email${searchParams.get('next') ? `?next=${encodeURIComponent(next)}` : ''}` },
      })
      if (resendError) setConfirmationError(authErrorMessage(resendError, 'Could not resend the confirmation email. Try again shortly.'))
      else setConfirmationMessage('A new confirmation email is on its way. Check your inbox and spam folder.')
    } catch (resendError) {
      setConfirmationError(authErrorMessage(resendError, 'Could not resend the confirmation email. Check your connection and try again.'))
    } finally {
      setResendingConfirmation(false)
    }
  }

  async function continueWithGoogle() {
    setError('')
    if (!supabase) { setError('Add your Supabase URL and anon key to .env, then restart the app.'); return }
    setGooglePending(true)
    const localHost = ['localhost', '127.0.0.1'].includes(window.location.hostname)
    const redirectOrigin = localHost ? window.location.origin : 'https://praiselyweb.vercel.app'
    try {
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${redirectOrigin}/login?next=${encodeURIComponent(next)}` },
      })
      if (oauthError) { setGooglePending(false); setError(authErrorMessage(oauthError, 'Could not start Google sign-in. Try again shortly.')) }
    } catch (oauthError) {
      setGooglePending(false)
      setError(authErrorMessage(oauthError, 'Could not start Google sign-in. Check your connection and try again.'))
    }
  }

  return (
    <AuthFrame>
      <div className="login-card-stage">
        <Music2 className="login-music-floater login-music-floater-one" aria-hidden="true" />
        <AudioLines className="login-music-floater login-music-floater-two" aria-hidden="true" />
        <Music2 className="login-music-floater login-music-floater-three" aria-hidden="true" />
        <AudioLines className="login-music-floater login-music-floater-four" aria-hidden="true" />
        <Music2 className="login-music-floater login-music-floater-five" aria-hidden="true" />
        <AudioLines className="login-music-floater login-music-floater-six" aria-hidden="true" />
        <section className="login-card login-page-card">
          {!isStandalonePwa() && <Link className="auth-back" to="/"><ArrowLeft size={15} /> Home</Link>}
          <div className="login-brand-lockup">
            <Link className="login-card-brand login-page-brand" to="/" aria-label="PRAISELY home"><img src="/praisely-app-icon-v5-512.png" alt="" aria-hidden="true" /><span>PRAISELY</span></Link>
            <p className="login-tagline">Your songs. His glory.</p>
          </div>
          <form className="auth-form" onSubmit={submit} noValidate>
            <Field label="Email address"><input autoComplete="email" inputMode="email" type="email" value={email} onChange={(event) => { setEmail(event.target.value); setNeedsConfirmation(false); setConfirmationMessage(''); setConfirmationError('') }} /></Field>
            <Field label="Password"><PasswordInput autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} /></Field>
            <div className="form-row-end"><Link to={`/forgot-password${searchParams.get('next') ? `?next=${encodeURIComponent(next)}` : ''}`}>Forgot password?</Link></div>
            {error && <AuthNotice kind="error">{error}</AuthNotice>}
            {needsConfirmation && <div className="login-confirmation-recovery"><button type="button" className="button button-secondary" disabled={resendingConfirmation} onClick={() => void resendConfirmation()}>{resendingConfirmation && <LoaderCircle className="spin" size={14} />} {resendingConfirmation ? 'Sending confirmation...' : 'Resend confirmation email'}</button>{confirmationError && <AuthNotice kind="error">{confirmationError}</AuthNotice>}{confirmationMessage && <AuthNotice kind="success">{confirmationMessage}</AuthNotice>}</div>}
            <button className={`button button-primary auth-submit login-sign-in${pending ? ' is-entering' : ''}`} disabled={pending || googlePending}>
              <span className="login-sign-in-mark" aria-hidden="true">{pending ? <LoaderCircle className="spin" size={16} /> : <Music2 size={17} strokeWidth={2.2} />}</span>
              <span className="login-sign-in-label">{pending ? 'Signing in...' : 'Sign in'}</span>
              <span className="login-sign-in-equalizer" aria-hidden="true"><i /><i /><i /><i /></span>
            </button>
            <p className="auth-legal">By signing in, you agree to our <Link to="/terms"><strong>Terms and Conditions</strong></Link> and <Link to="/privacy"><strong>Data Privacy Policy</strong></Link>.</p>
          </form>
          <div className="oauth-divider"><span>OR</span></div>
          <button className="button button-google" onClick={() => void continueWithGoogle()} disabled={pending || googlePending}>{googlePending ? <LoaderCircle className="spin" size={17} /> : <GoogleMark />} Continue with Google</button>
          <p className="auth-switch">New to Praisely? <Link to={`/register${searchParams.get('next') ? `?next=${encodeURIComponent(next)}` : ''}`}>Create an account</Link></p>
        </section>
        {pending && <div className="login-portal-transition" role="status" aria-live="polite">
          <div className="login-portal-vortex" aria-hidden="true">
            <span className="login-portal-ring login-portal-ring-outer" />
            <span className="login-portal-ring login-portal-ring-inner" />
            <span className="login-portal-note login-portal-note-one"><Music2 size={23} /></span>
            <span className="login-portal-note login-portal-note-two"><AudioLines size={21} /></span>
            <span className="login-portal-note login-portal-note-three"><Music2 size={17} /></span>
            <span className="login-portal-core" />
            <span className="login-portal-equalizer"><i /><i /><i /><i /><i /></span>
          </div>
          <div className="login-portal-copy">
            <span className="login-portal-eyebrow"><span /> PRAISELY · YOUR TEAM, IN STEP</span>
            <p>Entering your<br /><em>worship space.</em></p>
            <small>Gathering your songs and team</small>
          </div>
        </div>}
      </div>
    </AuthFrame>
  )
}

function GoogleMark() {
  return <svg className="google-mark" aria-hidden="true" viewBox="0 0 24 24" width="18" height="18"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.05 5.05 0 0 1-2.22 3.31v2.77h3.57c2.08-1.92 3.29-4.74 3.29-8.09Z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.99.66-2.25 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23Z"/><path fill="#FBBC05" d="M5.84 14.1a6.96 6.96 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84Z"/><path fill="#EA4335" d="M12 5.27c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 1.99 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84C6.71 7.2 9.14 5.27 12 5.27Z"/></svg>
}

export function OAuthCallbackPage() {
  const { user, loading } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [error, setError] = useState('')
  const next = getNextPath(searchParams)
  useEffect(() => {
    const providerError = searchParams.get('error_description') || searchParams.get('error')
    if (providerError) { setError(authErrorMessage(providerError, 'Google sign-in could not be completed. Please try again.')); return }
    if (loading) return
    if (user) navigate(next, { replace: true })
    else setError('Google sign-in did not finish. Please try again.')
  }, [loading, navigate, next, searchParams, user])
  return <AuthFrame eyebrow="GOOGLE SIGN-IN"><section className="login-card oauth-callback-card"><Link className="login-card-brand" to="/" aria-label="PRAISELY home"><img src="/praisely-app-icon-v5-512.png" alt="" aria-hidden="true" /><span>PRAISELY</span></Link><div className="song-loading">{error ? null : <LoaderCircle className="spin" size={18} />}{error ? 'Sign-in needs another try.' : 'Completing Google sign-in…'}</div>{error && <><AuthNotice kind="error">{error}</AuthNotice><ButtonLink to="/login" size="lg">Back to login</ButtonLink></>}</section></AuthFrame>
}

export function RegisterPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const next = getNextPath(searchParams)
  const [values, setValues] = useState({ fullName: '', displayName: '', email: '', password: '', confirmPassword: '', instrumentRole: '' })
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [needsEmail, setNeedsEmail] = useState(false)
  const [resendingConfirmation, setResendingConfirmation] = useState(false)
  const [resendMessage, setResendMessage] = useState('')
  const [resendError, setResendError] = useState('')
  function change(field: keyof typeof values, value: string) { setValues((current) => ({ ...current, [field]: value })) }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError('')
    const parsed = registerSchema.safeParse(values)
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? 'Check your details and try again.'); return }
    if (!supabase) { setError('Add your Supabase URL and anon key to .env, then restart the app.'); return }
    setPending(true)
    try {
      const { data, error: authError } = await supabase.auth.signUp({
        email: parsed.data.email,
        password: parsed.data.password,
        options: { emailRedirectTo: `${window.location.origin}/verify-email${searchParams.get('next') ? `?next=${encodeURIComponent(next)}` : ''}`, data: { full_name: parsed.data.fullName, display_name: parsed.data.displayName, instrument_role: parsed.data.instrumentRole } },
      })
      if (authError) { setError(authErrorMessage(authError, 'Could not create your account. Check your details and try again.')); return }
      if (data.session) navigate(next, { replace: true })
      else setNeedsEmail(true)
    } catch (signupError) {
      setError(authErrorMessage(signupError, 'Could not create your account. Check your connection and try again.'))
    } finally {
      setPending(false)
    }
  }

  async function resendConfirmation() {
    if (!supabase || resendingConfirmation) return
    setResendingConfirmation(true); setResendMessage(''); setResendError('')
    try {
      const { error: resendError } = await supabase.auth.resend({
        type: 'signup',
        email: values.email,
        options: { emailRedirectTo: `${window.location.origin}/verify-email${searchParams.get('next') ? `?next=${encodeURIComponent(next)}` : ''}` },
      })
      if (resendError) setResendError(authErrorMessage(resendError, 'Could not resend the confirmation email. Try again shortly.'))
      else setResendMessage('A new confirmation email is on its way. Check your inbox and spam folder.')
    } catch (resendError) {
      setResendError(authErrorMessage(resendError, 'Could not resend the confirmation email. Check your connection and try again.'))
    } finally {
      setResendingConfirmation(false)
    }
  }

  if (needsEmail) return <AuthFrame eyebrow="ONE LAST STEP"><div className="auth-back"><ArrowLeft size={15} /> ACCOUNT CREATED</div><AuthHeading eyebrow="CHECK YOUR INBOX" title="Verify your email.">We sent a confirmation link to <strong>{values.email}</strong>. Open it to finish creating your Praisely account.</AuthHeading><div className="email-confirmation-next-step"><AuthNotice kind="info">After confirming, return here and sign in. Your invitation link will still be waiting.</AuthNotice>{resendError && <AuthNotice kind="error">{resendError}</AuthNotice>}{resendMessage && <AuthNotice kind="success">{resendMessage}</AuthNotice>}<button className="button button-secondary email-resend-button" type="button" disabled={resendingConfirmation} onClick={() => void resendConfirmation()}>{resendingConfirmation && <LoaderCircle className="spin" size={15} />} {resendingConfirmation ? 'Sending confirmation...' : 'Resend confirmation email'}</button><ButtonLink className="email-confirmation-login" to={`/login${searchParams.get('next') ? `?next=${encodeURIComponent(next)}` : ''}`} size="lg">Continue to sign in</ButtonLink></div></AuthFrame>

  return <AuthFrame eyebrow="MAKE MUSIC TOGETHER"><section className="login-card register-card"><Link className="login-card-brand" to="/" aria-label="PRAISELY home"><img src="/praisely-app-icon-v5-512.png" alt="" aria-hidden="true" /><span>PRAISELY</span></Link><Link className="auth-back" to="/"><ArrowLeft size={15} /> Home</Link><AuthHeading eyebrow="YOUR TEAM STARTS HERE" title="Create your account.">Join your team with a profile that feels like you.</AuthHeading><form className="auth-form register-form" onSubmit={submit} noValidate><div className="form-grid"><Field label="Full name"><input autoComplete="name" value={values.fullName} onChange={(event) => change('fullName', event.target.value)} placeholder="Your full name" /></Field><Field label="Display name"><input autoComplete="nickname" value={values.displayName} onChange={(event) => change('displayName', event.target.value)} placeholder="Name your team sees" /></Field></div><Field label="Email address"><input autoComplete="email" inputMode="email" type="email" value={values.email} onChange={(event) => change('email', event.target.value)} placeholder="you@example.com" /></Field><Field label="Instrument or ministry role"><select value={values.instrumentRole} onChange={(event) => change('instrumentRole', event.target.value)}><option value="">Choose your role</option>{instruments.map((instrument) => <option key={instrument} value={instrument}>{instrument}</option>)}</select></Field><div className="form-grid"><Field label="Password"><PasswordInput autoComplete="new-password" value={values.password} onChange={(event) => change('password', event.target.value)} placeholder="At least 8 characters" /></Field><Field label="Confirm password"><PasswordInput autoComplete="new-password" value={values.confirmPassword} onChange={(event) => change('confirmPassword', event.target.value)} placeholder="Enter it again" /></Field></div>{error && <AuthNotice kind="error">{error}</AuthNotice>}<button className="button button-primary auth-submit" disabled={pending}>{pending ? <LoaderCircle className="spin" size={16} /> : null} Create account <ArrowUpRight size={16} /></button><p className="auth-legal">By creating an account, you agree to our <Link to="/terms"><strong>Terms and Conditions</strong></Link> and <Link to="/privacy"><strong>Data Privacy Policy</strong></Link>.</p></form><p className="auth-switch">Already have an account? <Link to={`/login${searchParams.get('next') ? `?next=${encodeURIComponent(next)}` : ''}`}>Sign in</Link></p></section></AuthFrame>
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
    try {
      const { error: authError } = await supabase.auth.resetPasswordForEmail(parsed.data, { redirectTo: `${window.location.origin}/reset-password${searchParams.get('next') ? `?next=${encodeURIComponent(next)}` : ''}` })
      if (authError) setError(authErrorMessage(authError, 'Could not send the reset link. Try again shortly.'))
      else setMessage('If an account exists for this email, a password reset link is on its way.')
    } catch (requestError) {
      setError(authErrorMessage(requestError, 'Could not send the reset link. Check your connection and try again.'))
    } finally {
      setPending(false)
    }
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
    try {
      const { error: authError } = await supabase.auth.updateUser({ password: parsed.data.password })
      if (authError) setError(authErrorMessage(authError, 'Could not update your password. Try again shortly.'))
      else { setMessage('Your password has been updated.'); window.setTimeout(() => navigate(next, { replace: true }), 900) }
    } catch (updateError) {
      setError(authErrorMessage(updateError, 'Could not update your password. Check your connection and try again.'))
    } finally {
      setPending(false)
    }
  }
  return <AuthFrame><Link className="auth-back" to="/login"><ArrowLeft size={15} /> Sign in</Link><AuthHeading eyebrow="PASSWORD RESET" title="Choose a new password.">{loading ? 'Checking your reset link…' : user ? 'Use at least 8 characters for your new password.' : 'Open the latest reset link from your inbox to continue.'}</AuthHeading>{user ? <form className="auth-form" onSubmit={submit} noValidate><Field label="New password"><PasswordInput autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" /></Field><Field label="Confirm new password"><PasswordInput autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Enter it again" /></Field>{error && <AuthNotice kind="error">{error}</AuthNotice>}{message && <AuthNotice kind="success">{message}</AuthNotice>}<button className="button button-primary auth-submit" disabled={pending}>{pending && <LoaderCircle className="spin" size={16} />} Update password <ArrowUpRight size={16} /></button></form> : !loading ? <><AuthNotice kind="error">This password reset session is missing or expired. Request a new link to continue.</AuthNotice><p className="auth-switch"><Link to={`/forgot-password${searchParams.get('next') ? `?next=${encodeURIComponent(next)}` : ''}`}>Request another reset link</Link></p></> : null}</AuthFrame>
}

export function VerifyEmailPage() {
  const { user, loading } = useAuth()
  const [searchParams] = useSearchParams()
  const next = getNextPath(searchParams)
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
      try {
        if (!supabase) { setError('Email confirmation is unavailable until Supabase is configured.'); setStatus('error'); return }
        if (tokenHash) {
          if (!isOtpType) { setError('This confirmation link has an unsupported type. Request a new email and try again.'); setStatus('error'); return }
          const { error: verifyError } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: otpType as 'signup' | 'email' })
          if (verifyError) { if (alive) { setError(authErrorMessage(verifyError, 'Could not confirm your email. Request a new link and try again.')); setStatus('error') }; return }
        } else if (!currentUser.current) {
          if (alive) { setError('This confirmation link is invalid or has expired. Request a new confirmation email and try again.'); setStatus('error') }
          return
        }
        await supabase.auth.signOut({ scope: 'local' }).catch(() => {})
        if (alive) setStatus('success')
      } catch (confirmationError) {
        if (alive) {
          setError(authErrorMessage(confirmationError, 'Could not confirm your email. Check your connection and open the link again.'))
          setStatus('error')
        }
      }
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
  return <AuthFrame eyebrow="EMAIL CONFIRMATION"><section className="login-card signup-confirmation-card">{success && <div className="signup-confetti" aria-hidden="true">{confetti}</div>}<Link className="login-card-brand" to="/" aria-label="PRAISELY home"><img src="/praisely-app-icon-v5-512.png" alt="" aria-hidden="true" /><span>PRAISELY</span></Link><div className={`signup-confirmation-mark ${success ? 'confirmation-success' : ''}`}>{status === 'checking' ? <LoaderCircle className="spin" size={25} /> : <BadgeCheck size={27} />}</div><AuthHeading eyebrow={status === 'checking' ? 'CHECKING YOUR EMAIL' : success ? 'EMAIL CONFIRMED' : status === 'error' ? 'CONFIRMATION ISSUE' : 'EMAIL CONFIRMATION'} title={status === 'checking' ? 'One moment.' : success ? 'Thank you for signing up to Praisely!' : status === 'error' ? 'We couldn’t confirm your email.' : 'Check your email to confirm.'}>{status === 'checking' ? 'We’re verifying your confirmation link.' : success ? 'Your email is confirmed. You may now close this page and log in to your Praisely app.' : status === 'error' ? error : 'Open the confirmation link sent to your Gmail account to finish signing up.'}</AuthHeading>{success ? <ButtonLink className="signup-confirmation-login" to={`/login${searchParams.get('next') ? `?next=${encodeURIComponent(next)}` : ''}`} size="lg">Go to login <ArrowUpRight size={16} /></ButtonLink> : status === 'error' ? <ButtonLink to={`/login${searchParams.get('next') ? `?next=${encodeURIComponent(next)}` : ''}`} variant="secondary">Back to login</ButtonLink> : status === 'instruction' ? <ButtonLink to={`/login${searchParams.get('next') ? `?next=${encodeURIComponent(next)}` : ''}`} variant="secondary">Back to login</ButtonLink> : <div className="song-loading"><LoaderCircle className="spin" size={16} /> Confirming account…</div>}</section></AuthFrame>
}

