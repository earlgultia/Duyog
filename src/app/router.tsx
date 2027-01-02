import { createBrowserRouter, Link, Navigate, Outlet, RouterProvider, useLocation } from 'react-router-dom'
import { lazy, Suspense, useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, ArrowUpRight, BookOpen, Building2, Guitar, House, MonitorPlay, Music2, Radio, RefreshCw, Smartphone, UsersRound } from 'lucide-react'
import { ButtonLink } from '../components/ui/button'
import { LoadingEqualizer } from '../components/ui/loading-equalizer'
import { PwaStatus } from '../components/shared/pwa-status'
import { InstallAppButton } from '../components/shared/install-app-button'
import { CookieConsent, openCookieSettings } from '../components/shared/cookie-consent'
import { AuthProvider, useAuth } from '../features/auth/auth-provider'
import { ProtectedRoute } from '../features/auth/protected-route'

const LoginPage = lazy(() => import('../features/auth/auth-pages').then((module) => ({ default: module.LoginPage })))
const RegisterPage = lazy(() => import('../features/auth/auth-pages').then((module) => ({ default: module.RegisterPage })))
const ForgotPasswordPage = lazy(() => import('../features/auth/auth-pages').then((module) => ({ default: module.ForgotPasswordPage })))
const ResetPasswordPage = lazy(() => import('../features/auth/auth-pages').then((module) => ({ default: module.ResetPasswordPage })))
const VerifyEmailPage = lazy(() => import('../features/auth/auth-pages').then((module) => ({ default: module.VerifyEmailPage })))
const OAuthCallbackPage = lazy(() => import('../features/auth/auth-pages').then((module) => ({ default: module.OAuthCallbackPage })))
const SongLibraryPage = lazy(() => import('../features/songs/song-pages').then((module) => ({ default: module.SongLibraryPage })))
const SongEditorPage = lazy(() => import('../features/songs/song-pages').then((module) => ({ default: module.SongEditorPage })))
const SongDetailPage = lazy(() => import('../features/songs/song-pages').then((module) => ({ default: module.SongDetailPage })))
const RoomListPage = lazy(() => import('../features/rooms/room-pages').then((module) => ({ default: module.RoomListPage })))
const ArchivedRoomsPage = lazy(() => import('../features/rooms/room-pages').then((module) => ({ default: module.ArchivedRoomsPage })))
const RoomCreatePage = lazy(() => import('../features/rooms/room-pages').then((module) => ({ default: module.RoomCreatePage })))
const RoomDetailPage = lazy(() => import('../features/rooms/room-pages').then((module) => ({ default: module.RoomDetailPage })))
const RoomPlaylistPage = lazy(() => import('../features/rooms/room-pages').then((module) => ({ default: module.RoomPlaylistPage })))
const RoomMembersPage = lazy(() => import('../features/rooms/room-pages').then((module) => ({ default: module.RoomMembersPage })))
const RoomInvitePage = lazy(() => import('../features/rooms/room-pages').then((module) => ({ default: module.RoomInvitePage })))
const JoinRoomInvitationPage = lazy(() => import('../features/rooms/room-pages').then((module) => ({ default: module.JoinRoomInvitationPage })))
const QrScanPage = lazy(() => import('../features/rooms/qr-scan-page').then((module) => ({ default: module.QrScanPage })))
const HostSessionPage = lazy(() => import('../features/sessions/session-pages').then((module) => ({ default: module.HostSessionPage })))
const MemberDisplayPage = lazy(() => import('../features/sessions/session-pages').then((module) => ({ default: module.MemberDisplayPage })))
const ProjectorDisplayPage = lazy(() => import('../features/sessions/session-pages').then((module) => ({ default: module.ProjectorDisplayPage })))
const SessionHistoryPage = lazy(() => import('../features/sessions/session-pages').then((module) => ({ default: module.SessionHistoryPage })))
const SessionInvitationPage = lazy(() => import('../features/sessions/session-pages').then((module) => ({ default: module.SessionInvitationPage })))
const SettingsPage = lazy(() => import('../features/settings/settings-page').then((module) => ({ default: module.SettingsPage })))
const OrganizationListPage = lazy(() => import('../features/organizations/organization-pages').then((module) => ({ default: module.OrganizationListPage })))
const OrganizationCreatePage = lazy(() => import('../features/organizations/organization-pages').then((module) => ({ default: module.OrganizationCreatePage })))
const OrganizationDetailPage = lazy(() => import('../features/organizations/organization-pages').then((module) => ({ default: module.OrganizationDetailPage })))
const OrganizationMembersPage = lazy(() => import('../features/organizations/organization-pages').then((module) => ({ default: module.OrganizationMembersPage })))
const DashboardPage = lazy(() => import('../features/profile/profile-pages').then((module) => ({ default: module.DashboardPage })))
const ProfilePage = lazy(() => import('../features/profile/profile-pages').then((module) => ({ default: module.ProfilePage })))
const ServiceCalendarPage = lazy(() => import('../features/profile/profile-pages').then((module) => ({ default: module.ServiceCalendarPage })))
const AdminPage = lazy(() => import('../features/admin/admin-page').then((module) => ({ default: module.AdminPage })))
const PlatformNotePopup = lazy(() => import('../features/admin/platform-note-popup').then((module) => ({ default: module.PlatformNotePopup })))
const TermsPage = lazy(() => import('../features/legal/legal-pages').then((module) => ({ default: module.TermsPage })))
const PrivacyPage = lazy(() => import('../features/legal/legal-pages').then((module) => ({ default: module.PrivacyPage })))
const CookiePolicyPage = lazy(() => import('../features/legal/legal-pages').then((module) => ({ default: module.CookiePolicyPage })))

function HomePage() {
  return (
    <main className="landing-page">
      <header className="landing-nav">
        <Link className="brand" to="/" aria-label="PRAISELY home"><img className="landing-brand-icon" src="/praisely-app-icon-v5-512.png" alt="" aria-hidden="true" /><span>PRAISELY</span></Link>
        <div className="landing-nav-links"><a href="#how-it-works">How it works</a><a href="#features">Features</a><InstallAppButton /><Link to="/login">Sign in <ArrowUpRight size={15} /></Link></div>
      </header>
      <section className="hero-section">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-dot" /> MADE FOR THE MOMENT</div>
          <h1>Every musician.<br /><em>In the same moment.</em></h1>
          <p className="hero-description">A shared songbook for your worship team. Prepare your set, invite your team, and keep every musician on the same verse.</p>
          <div className="hero-actions"><ButtonLink to="/register" size="lg">Create your workspace <ArrowUpRight size={17} /></ButtonLink><a className="text-link" href="#how-it-works">See how Praisely works <span>↓</span></a></div>
          <div className="hero-note"><span className="note-line" /> Built for the way worship actually moves.</div>
        </div>
        <div className="hero-art" aria-label="Illustration of a synchronized worship set">
          <div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" />
          <div className="art-label art-label-top"><span className="live-pulse" /> LIVE SET <span className="label-separator">/</span> 03 SONGS</div>
          <div className="song-card card-back"><span className="card-kicker">UP NEXT · 02</span><span className="card-title">Build My Life</span><span className="card-meta">Housefires <span>·</span> D</span><div className="card-bars"><i /><i /><i /><i /><i /><i /><i /><i /></div></div>
          <div className="song-card card-front"><span className="card-kicker">NOW PLAYING · 01</span><span className="card-title">Goodness of God</span><span className="card-meta">Bethel Music <span>·</span> A</span><div className="song-rule" /><div className="lyric-preview"><span>[A]</span> I love You, Lord<br />Oh, Your mercy never fails me</div><div className="card-footer"><span><span className="live-pulse" /> EVERYONE IN SYNC</span><span>01 / 08</span></div></div>
          <div className="device-chip chip-one"><span className="avatar avatar-green">M</span><span><b>Marcus</b><small>Lead guitar</small></span><span className="sync-check">✓</span></div>
          <div className="device-chip chip-two"><span className="avatar avatar-orange">J</span><span><b>Janelle</b><small>Keys</small></span><span className="sync-check">✓</span></div>
          <div className="art-label art-label-bottom"><span className="signal-bars">▂▃▅</span> ONE SHARED MOMENT</div>
          <div className="art-cross">✳</div>
        </div>
      </section>
      <section className="value-strip">
        <div className="value-intro"><span>LESS LOOKING AROUND.</span><span>MORE PLAYING TOGETHER.</span></div>
        <div className="value-item"><span className="value-icon"><Music2 size={19} /></span><div><b>One songbook</b><small>Lyrics and chords, organized your way.</small></div></div>
        <div className="value-item"><span className="value-icon"><Radio size={19} /></span><div><b>In step, live</b><small>The leader moves. Everyone follows.</small></div></div>
        <div className="value-item"><span className="value-icon"><UsersRound size={19} /></span><div><b>Your whole team</b><small>Made for every role on the platform.</small></div></div>
      </section>
      <section className="landing-flow" id="how-it-works">
        <div className="landing-section-heading"><p className="eyebrow"><span className="eyebrow-dot" /> A SIMPLE SERVICE FLOW</p><h2>From first chord<br />to <em>one shared moment.</em></h2><p>Prepare the music before the gathering, then lead the set without losing the team between songs.</p></div>
        <div className="landing-flow-steps">
          <article><span className="landing-step-number">01</span><BookOpen size={19} /><h3>Prepare your set</h3><p>Build a song library with lyrics, chords, sections, and song details. Arrange a room playlist and choose a service key for each song.</p></article>
          <article><span className="landing-step-number">02</span><UsersRound size={19} /><h3>Bring your team in</h3><p>Invite musicians to a worship room with a link or QR code. Keep room membership and organization collaboration clear for your team.</p></article>
          <article><span className="landing-step-number">03</span><Radio size={19} /><h3>Lead it together</h3><p>Start a live session and move through songs and sections. Musicians follow on their phones while a projector can show the current slide.</p></article>
        </div>
      </section>
      <section className="landing-features" id="features">
        <div className="landing-section-heading landing-features-heading"><p className="eyebrow"><span className="eyebrow-dot" /> MADE FOR THE DETAILS</p><h2>Everything around<br />the <em>song matters.</em></h2><p>Keep the preparation, people, and presentation connected in one workspace.</p></div>
        <div className="landing-feature-grid">
          <article><span className="landing-feature-icon"><Music2 size={18} /></span><div><h3>Song library</h3><p>Store lyrics and ChordPro sections, find songs quickly, and keep favorites close for the next set.</p></div></article>
          <article><span className="landing-feature-icon"><RefreshCw size={18} /></span><div><h3>Flexible keys</h3><p>Transpose a room song for the service while preserving the original songbook version.</p></div></article>
          <article><span className="landing-feature-icon"><UsersRound size={18} /></span><div><h3>Rooms and roles</h3><p>Prepare playlists, manage member requests, and give co-hosts the permissions they need.</p></div></article>
          <article><span className="landing-feature-icon"><Building2 size={18} /></span><div><h3>Organizations</h3><p>Share songs and reusable sets with your organization and coordinate worship rooms together.</p></div></article>
          <article><span className="landing-feature-icon"><MonitorPlay size={18} /></span><div><h3>Live presentation</h3><p>Keep every display on the current song and section, with a separate projector view for the room.</p></div></article>
          <article><span className="landing-feature-icon"><Smartphone size={18} /></span><div><h3>Ready for mobile</h3><p>Use Praisely in a mobile browser or install it as a PWA on supported phones and devices.</p></div></article>
        </div>
      </section>
      <section className="landing-views" aria-labelledby="landing-views-title">
        <div className="landing-section-heading"><p className="eyebrow"><span className="eyebrow-dot" /> ONE SET, THREE VIEWS</p><h2 id="landing-views-title">Everyone sees what<br />they <em>need to lead.</em></h2><p>Keep the musician display useful and the audience view simple while the host guides the service.</p></div>
        <div className="landing-view-grid">
          <article><span className="landing-view-icon"><Radio size={18} /></span><span className="landing-view-label">HOST</span><h3>Lead the moment</h3><p>Move between songs and sections, pause or resume, and keep the set list in view.</p></article>
          <article><span className="landing-view-icon"><Guitar size={18} /></span><span className="landing-view-label">MUSICIAN</span><h3>Follow your way</h3><p>See the live section with chords, then adjust key, text size, theme, and scrolling for your device.</p></article>
          <article><span className="landing-view-icon"><MonitorPlay size={18} /></span><span className="landing-view-label">PROJECTOR</span><h3>Keep lyrics clear</h3><p>Open a separate audience view with lyrics and slide progress, without chord symbols.</p></article>
        </div>
      </section>
      <section className="landing-faq">
        <div className="landing-section-heading"><p className="eyebrow"><span className="eyebrow-dot" /> GOOD TO KNOW</p><h2>A few helpful<br /><em>answers.</em></h2></div>
        <div className="landing-faq-list">
          <article><h3>Who is Praisely for?</h3><p>Worship leaders, musicians, and teams who want one shared place to prepare songs and follow a live service.</p></article>
          <article><h3>Can I choose another key?</h3><p>Yes. Transpose a song for a room set and save a personal preferred key for future sets. The shared songbook chart stays unchanged.</p></article>
          <article><h3>What does the projector show?</h3><p>The projector view displays lyrics and slide progress without chord symbols. Musicians can keep chords on their own screens.</p></article>
          <article><h3>How do I install it?</h3><p>On Android, use Chrome’s Install app option. On iPhone or iPad, open Praisely in Safari, tap Share, then Add to Home Screen. In Messenger, open the page in Safari or Chrome first.</p></article>
          <article><h3>How does team sharing work?</h3><p>Invite people to a worship room or collaborate through an organization. Room and organization access controls determine which shared songs and sets members can open.</p></article>
          <article><h3>Does Praisely work without internet?</h3><p>Cloud saves and live room updates need an internet connection. Song and playlist editor drafts can recover locally on the same device.</p></article>
          <article><h3>How do teams get started?</h3><p>Create an account, add songs with their sections, prepare a room playlist, then invite the team and start a live session.</p></article>
        </div>
      </section>
      <section className="landing-cta"><span className="eyebrow"><span className="eyebrow-dot" /> YOUR NEXT SERVICE STARTS HERE</span><h2>Make the next set<br />easier to lead.</h2><p>Bring the songs, the team, and the moment into step.</p><ButtonLink to="/register" size="lg">Create your workspace <ArrowRight size={16} /></ButtonLink></section>
      <footer className="landing-footer"><span>PRAISELY</span><span>For the team behind the song.</span><nav className="landing-footer-links"><Link to="/terms">Terms</Link><Link to="/privacy">Privacy</Link><Link to="/cookies">Cookies</Link><button type="button" onClick={openCookieSettings}>Cookie settings</button></nav></footer>
    </main>
  )
}

function HomeRoute() {
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
  return isStandalone ? <Navigate to="/login" replace /> : <HomePage />
}

function RoutePage() {
  return <main className="not-found-page"><section className="not-found-card"><Link className="back-link" to="/"><ArrowLeft size={15} /> Back to home</Link><img src="/praisely-app-icon-v5-192.png" alt="" /><p className="eyebrow"><span className="eyebrow-dot" /> PAGE NOT FOUND</p><h1>This page went<br /><em>off the set list.</em></h1><p className="not-found-copy">The link may be old or the address may have a typo. Choose a section below to keep going.</p><div className="not-found-links"><Link to="/dashboard"><House size={16} /> Home</Link><Link to="/songs"><Music2 size={16} /> Song library</Link><Link to="/rooms"><UsersRound size={16} /> Rooms</Link><Link to="/sessions"><Radio size={16} /> Sessions</Link><Link to="/organizations"><Building2 size={16} /> Organizations</Link></div><ButtonLink to="/login" variant="secondary">Sign in to Praisely</ButtonLink></section></main>
}

function prefetchRoute(path: string) {
  if (path === '/dashboard' || path === '/profile') void import('../features/profile/profile-pages')
  else if (path.startsWith('/songs')) void import('../features/songs/song-pages')
  else if (path.startsWith('/rooms')) void import('../features/rooms/room-pages')
  else if (path.startsWith('/sessions')) void import('../features/sessions/session-pages')
  else if (path.startsWith('/organizations')) void import('../features/organizations/organization-pages')
  else if (path === '/settings') void import('../features/settings/settings-page')
  else if (path === '/scan') void import('../features/rooms/qr-scan-page')
}

function MobileBottomNav() {
  const { user, loading } = useAuth()
  const { pathname } = useLocation()
  if (loading || !user || pathname.startsWith('/admin') || pathname === '/scan' || pathname.startsWith('/join/') || pathname.endsWith('/host') || pathname.endsWith('/display') || pathname.endsWith('/projector')) return null
  const items = [
    { to: '/dashboard', label: 'Home', icon: House },
    { to: '/songs', label: 'Song library', icon: Music2 },
    { to: '/rooms', label: 'Rooms', icon: UsersRound },
    { to: '/sessions', label: 'Sessions', icon: Radio },
    { to: '/organizations', label: 'Organizations', icon: Building2 },
  ]
  return <nav className="mobile-bottom-nav" aria-label="Main navigation">{items.map(({ to, label, icon: Icon }) => { const active = pathname === to || pathname.startsWith(`${to}/`); const prefetch = () => prefetchRoute(to); return <Link key={to} to={to} className={active ? 'active' : ''} aria-current={active ? 'page' : undefined} onPointerEnter={prefetch} onFocus={prefetch} onTouchStart={prefetch}><Icon size={18} strokeWidth={active ? 2.2 : 1.7} /><span>{label}</span></Link> })}</nav>
}

function RootLayout() { return <><Outlet /><MobileBottomNav /><CookieConsent /><Suspense fallback={null}><PlatformNotePopup /></Suspense></> }

export const router = createBrowserRouter([
  { element: <RootLayout />, children: [
  { path: '/', element: <HomeRoute /> },
  { path: '/login', element: <LoginPage /> },
  { path: '/terms', element: <TermsPage /> },
  { path: '/privacy', element: <PrivacyPage /> },
  { path: '/cookies', element: <CookiePolicyPage /> },
  { path: '/register', element: <RegisterPage /> },
  { path: '/forgot-password', element: <ForgotPasswordPage /> },
  { path: '/reset-password', element: <ResetPasswordPage /> },
  { path: '/verify-email', element: <VerifyEmailPage /> },
  { path: '/auth/callback', element: <OAuthCallbackPage /> },
  { path: '/dashboard', element: <ProtectedRoute><DashboardPage /></ProtectedRoute> },
  { path: '/profile', element: <ProtectedRoute><ProfilePage /></ProtectedRoute> },
  { path: '/calendar', element: <ProtectedRoute><ServiceCalendarPage /></ProtectedRoute> },
  { path: '/join/:token', element: <ProtectedRoute><JoinRoomInvitationPage /></ProtectedRoute> },
  { path: '/scan', element: <ProtectedRoute><QrScanPage /></ProtectedRoute> },
  { path: '/songs', element: <ProtectedRoute><SongLibraryPage /></ProtectedRoute> },
  { path: '/songs/create', element: <ProtectedRoute><SongEditorPage /></ProtectedRoute> },
  { path: '/songs/:id/edit', element: <ProtectedRoute><SongEditorPage /></ProtectedRoute> },
  { path: '/songs/:id', element: <ProtectedRoute><SongDetailPage /></ProtectedRoute> },
  { path: '/rooms', element: <ProtectedRoute><RoomListPage /></ProtectedRoute> },
  { path: '/rooms/archived', element: <ProtectedRoute><ArchivedRoomsPage /></ProtectedRoute> },
  { path: '/rooms/create', element: <ProtectedRoute><RoomCreatePage /></ProtectedRoute> },
  { path: '/rooms/:id/playlist', element: <ProtectedRoute><RoomPlaylistPage /></ProtectedRoute> },
  { path: '/rooms/:id/members', element: <ProtectedRoute><RoomMembersPage /></ProtectedRoute> },
  { path: '/rooms/:id/invite', element: <ProtectedRoute><RoomInvitePage /></ProtectedRoute> },
  { path: '/rooms/:id', element: <ProtectedRoute><RoomDetailPage /></ProtectedRoute> },
  { path: '/sessions/:id/host', element: <ProtectedRoute><HostSessionPage /></ProtectedRoute> },
  { path: '/sessions/:id/display', element: <ProtectedRoute><MemberDisplayPage /></ProtectedRoute> },
  { path: '/sessions/:id/projector', element: <ProtectedRoute><ProjectorDisplayPage /></ProtectedRoute> },
  { path: '/sessions/:id/invite', element: <ProtectedRoute><SessionInvitationPage /></ProtectedRoute> },
  { path: '/sessions', element: <ProtectedRoute><SessionHistoryPage /></ProtectedRoute> },
  { path: '/admin', element: <ProtectedRoute><AdminPage /></ProtectedRoute> },
  { path: '/settings', element: <ProtectedRoute><SettingsPage /></ProtectedRoute> },
  { path: '/organizations', element: <ProtectedRoute><OrganizationListPage /></ProtectedRoute> },
  { path: '/organizations/create', element: <ProtectedRoute><OrganizationCreatePage /></ProtectedRoute> },
  { path: '/organizations/:id/members', element: <ProtectedRoute><OrganizationMembersPage /></ProtectedRoute> },
  { path: '/organizations/:id', element: <ProtectedRoute><OrganizationDetailPage /></ProtectedRoute> },
  { path: '*', element: <RoutePage /> },
  ] },
])

export function AppRouter() {
  return <AuthProvider><LaunchIntro /><PwaStatus /><Suspense fallback={<div className="auth-loading"><LoadingEqualizer size={19} /> Opening your Praisely workspace…</div>}><RouterProvider router={router} /></Suspense></AuthProvider>
}

function LaunchIntro() {
  const [visible, setVisible] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    if (!visible) return
    const timeout = window.setTimeout(() => setVisible(false), 2200)
    return () => window.clearTimeout(timeout)
  }, [visible])

  if (!visible) return null
  return <div className="launch-intro" aria-hidden="true"><div className="launch-mark"><span className="launch-wave launch-wave-one" /><span className="launch-wave launch-wave-two" /><img className="launch-icon" src="/praisely-app-icon-v5-512.png" alt="" /></div><div className="launch-equalizer"><i /><i /><i /><i /><i /></div><strong className="launch-wordmark">PRAISELY</strong><span className="launch-tagline">YOUR SONGS. HIS GLORY.</span></div>
}
