import { createBrowserRouter, Link, Outlet, RouterProvider, useLocation } from 'react-router-dom'
import { lazy, Suspense } from 'react'
import { ArrowLeft, ArrowUpRight, Building2, Guitar, House, Music2, Radio, UsersRound } from 'lucide-react'
import { ButtonLink } from '../components/ui/button'
import { AppShell } from '../components/shared/app-shell'
import { PwaStatus } from '../components/shared/pwa-status'
import { InstallAppButton } from '../components/shared/install-app-button'
import { AuthProvider, useAuth } from '../features/auth/auth-provider'
import { ProtectedRoute } from '../features/auth/protected-route'

const isSupabaseConfigured = Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY)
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
const TermsPage = lazy(() => import('../features/legal/legal-pages').then((module) => ({ default: module.TermsPage })))
const PrivacyPage = lazy(() => import('../features/legal/legal-pages').then((module) => ({ default: module.PrivacyPage })))

function HomePage() {
  return (
    <main className="landing-page">
      <header className="landing-nav">
        <Link className="brand" to="/" aria-label="DUYOG home"><img className="landing-brand-icon" src="/icon.svg" alt="" aria-hidden="true" /><span>DUYOG</span></Link>
        <div className="landing-nav-links"><a href="#how-it-works">How it works</a><InstallAppButton /><Link to="/login">Sign in <ArrowUpRight size={15} /></Link></div>
      </header>
      <section className="hero-section">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-dot" /> MADE FOR THE MOMENT</div>
          <h1>Every musician.<br /><em>In the same moment.</em></h1>
          <p className="hero-description">A shared songbook for your worship team. Prepare your set, invite your team, and keep every musician on the same verse.</p>
          <div className="hero-actions"><ButtonLink to="/register" size="lg">Create your workspace <ArrowUpRight size={17} /></ButtonLink><a className="text-link" href="#how-it-works">See how Duyog works <span>↓</span></a></div>
          <div className="hero-note"><span className="note-line" /> Built for the way worship actually moves.</div>
        </div>
        <div className="hero-art" aria-label="Illustration of a synchronized worship set">
          <div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" />
          <div className="art-label art-label-top"><span className="live-pulse" /> LIVE SET <span className="label-separator">/</span> 03 SONGS</div>
          <div className="song-card card-back"><span className="card-kicker">UP NEXT · 02</span><span className="card-title">Build My Life</span><span className="card-meta">Housefires <span>·</span> D</span><div className="card-bars"><i /><i /><i /><i /><i /><i /><i /><i /></div></div>
          <div className="song-card card-front"><span className="card-kicker">NOW PLAYING · 01</span><span className="card-title">Goodness of God</span><span className="card-meta">Bethel Music <span>·</span> A</span><div className="song-rule" /><div className="lyric-preview"><span>[A]</span> I love You, Lord<br />Oh, Your mercy never fails me</div><div className="card-footer"><span><span className="live-pulse" /> EVERYONE IN SYNC</span><span>01 / 08</span></div></div>
          <div className="device-chip chip-one"><span className="avatar avatar-green">M</span><span><b>Marcus</b><small>Lead guitar</small></span><span className="sync-check">✓</span></div>
          <div className="device-chip chip-two"><span className="avatar avatar-orange">J</span><span><b>Janelle</b><small>Keys</small></span><span className="sync-check">✓</span></div>
          <div className="art-label art-label-bottom"><span className="signal-bars">▂▄▆</span> ONE SHARED MOMENT</div>
          <div className="art-cross">✳</div>
        </div>
      </section>
      <section className="value-strip" id="how-it-works">
        <div className="value-intro"><span>LESS LOOKING AROUND.</span><span>MORE PLAYING TOGETHER.</span></div>
        <div className="value-item"><span className="value-icon"><Music2 size={19} /></span><div><b>One songbook</b><small>Lyrics and chords, organized your way.</small></div></div>
        <div className="value-item"><span className="value-icon"><Radio size={19} /></span><div><b>In step, live</b><small>The leader moves. Everyone follows.</small></div></div>
        <div className="value-item"><span className="value-icon"><UsersRound size={19} /></span><div><b>Your whole team</b><small>Made for every role on the platform.</small></div></div>
      </section>
      <footer className="landing-footer"><span>DUYOG <span className="footer-tagline">· Duyog sa Pagdayeg</span></span><span>For the team behind the song.</span><nav className="landing-footer-links"><Link to="/terms">Terms</Link><Link to="/privacy">Privacy</Link></nav></footer>
    </main>
  )
}

function FoundationPage({ title }: { title: string }) {
  return <AppShell><section className="foundation-page"><Link className="back-link" to="/"><ArrowLeft size={15} /> Back to home</Link><div className="foundation-mark"><Guitar size={23} /></div><p className="eyebrow">DUYOG FOUNDATION</p><h1>{title}</h1><p>This route is in place for the next implementation phase. No account or backend action is simulated here.</p><div className={`setup-status ${isSupabaseConfigured ? 'configured' : ''}`}><span />{isSupabaseConfigured ? 'Supabase environment values detected' : 'Supabase connection is not configured yet'}</div><ButtonLink to="/" variant="secondary">Return to DUYOG</ButtonLink></section></AppShell>
}

function RoutePage({ title }: { title: string }) { return <FoundationPage title={title} /> }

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
  if (loading || !user || pathname === '/scan' || pathname.startsWith('/join/') || pathname.endsWith('/host') || pathname.endsWith('/display') || pathname.endsWith('/projector')) return null
  const items = [
    { to: '/dashboard', label: 'Home', icon: House },
    { to: '/songs', label: 'Song library', icon: Music2 },
    { to: '/rooms', label: 'Rooms', icon: UsersRound },
    { to: '/sessions', label: 'Sessions', icon: Radio },
    { to: '/organizations', label: 'Organizations', icon: Building2 },
  ]
  return <nav className="mobile-bottom-nav" aria-label="Main navigation">{items.map(({ to, label, icon: Icon }) => { const active = pathname === to || pathname.startsWith(`${to}/`); const prefetch = () => prefetchRoute(to); return <Link key={to} to={to} className={active ? 'active' : ''} aria-current={active ? 'page' : undefined} onPointerEnter={prefetch} onFocus={prefetch} onTouchStart={prefetch}><Icon size={18} strokeWidth={active ? 2.2 : 1.7} /><span>{label}</span></Link> })}</nav>
}

function RootLayout() { return <><Outlet /><MobileBottomNav /></> }

export const router = createBrowserRouter([
  { element: <RootLayout />, children: [
  { path: '/', element: <HomePage /> },
  { path: '/login', element: <LoginPage /> },
  { path: '/terms', element: <TermsPage /> },
  { path: '/privacy', element: <PrivacyPage /> },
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
  { path: '*', element: <RoutePage title="Page not found" /> },
  ] },
])

export function AppRouter() {
  return <AuthProvider><PwaStatus /><Suspense fallback={<div className="auth-loading">Opening your Duyog workspace…</div>}><RouterProvider router={router} /></Suspense></AuthProvider>
}
