import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { openCookieSettings } from '../../components/shared/cookie-consent'

function LegalLayout({ title, label, children, showSetupNote = true }: { title: string; label: string; children: ReactNode; showSetupNote?: boolean }) {
  return <main className="legal-page"><header className="legal-topbar"><Link className="legal-brand" to="/"><img src="/praisely-app-icon-v5-512.png" alt="" /><span>PRAISELY</span></Link><Link className="legal-home" to="/">Back to home</Link></header><article className="legal-document"><div className="legal-eyebrow">PRAISELY · {label}</div><h1>{title}</h1><p className="legal-updated">Last updated: January 2, 2027</p><div className="legal-body">{children}</div>{showSetupNote && <aside className="legal-setup-note"><b>Before public launch</b><span>Replace the bracketed operator and privacy-contact details below with monitored, accurate information.</span></aside>}<footer className="legal-footer"><Link to="/terms">Terms and Conditions</Link><Link to="/privacy">Data Privacy Policy</Link><Link to="/cookies">Cookie Policy</Link><button type="button" onClick={openCookieSettings}>Cookie settings</button><Link to="/">PRAISELY home</Link></footer></article></main>
}

export function CookiePolicyPage() {
  return <LegalLayout title="Cookie Policy" label="COOKIES AND BROWSER STORAGE" showSetupNote={false}>
    <p>This policy explains how PRAISELY uses cookies and similar browser storage. It describes the current app behavior and the choices available to you.</p>
    <h2>1. What PRAISELY uses today</h2>
    <p>The PRAISELY app does not currently set analytics or advertising cookies. It uses essential browser storage for sign-in/session handling through Supabase, recovering song and room playlist drafts on the same device, caching a profile avatar, and remembering your cookie choice. The app also uses a service worker to cache app files for PWA operation. These items are stored by the browser and are not all cookies.</p>
    <h2>2. Essential storage</h2>
    <p>Essential storage supports requested features, security, and app operation. It cannot be turned off in the cookie settings while using the app. If you clear browser storage, you may be signed out, lose locally saved drafts, or need to reinstall/reload cached app files. Cloud-saved Praisely content is stored separately in the service backend.</p>
    <h2>3. Optional categories</h2>
    <p>Analytics and personalization options are available in the consent settings so you can record your preference. PRAISELY currently has no analytics or advertising cookie integrations enabled, and these optional choices do not enable a third-party tool today. If optional cookies or similar technologies are introduced, PRAISELY should update this policy and use them only in line with your choice and applicable requirements.</p>
    <h2>4. Third-party services</h2>
    <p>Supabase provides account authentication, database, file storage, and real-time features. The app hosting provider serves PRAISELY. These providers may process technical information needed to deliver and secure their services under their own policies. This policy covers PRAISELY’s app behavior and does not replace a provider’s privacy or cookie notice.</p>
    <h2>5. Managing your choice</h2>
    <p>On first visit, choose “Accept all,” “Essential only,” or open “Settings.” You can reopen settings from the Cookie Policy page at any time. Your choice is stored in this browser’s local storage. Clearing site data removes that record and PRAISELY will ask again. You can also control cookies and storage in your browser settings, though blocking essential storage can prevent sign-in and some app features from working.</p>
    <h2>6. Contact</h2>
    <p>For questions about cookies or browser storage, contact the PRAISELY privacy contact listed in the <Link to="/privacy">Data Privacy Policy</Link>.</p>
  </LegalLayout>
}

export function TermsPage() {
  return <LegalLayout title="Terms and Conditions" label="SERVICE TERMS">
    <p>These Terms govern your access to and use of PRAISELY, a songbook and synchronized presentation workspace for worship teams. By creating an account or using PRAISELY, you agree to these Terms. If you do not agree, do not use the service.</p>
    <h2>1. The service</h2>
    <p>PRAISELY lets account holders create and organize songs and playlists, form worship rooms and organizations, invite team members, and display a live presentation across connected devices. Features may change as the service develops. Some features require an internet connection and a working third-party service.</p>
    <h2>2. Accounts and access</h2>
    <p>Provide accurate account information, keep your sign-in details private, and tell us promptly if you believe someone has accessed your account without permission. You are responsible for activity performed through your account, subject to applicable law. You must have legal capacity to accept these Terms. If you are not old enough to do so where you live, use PRAISELY only with the authorization and supervision required from a parent, guardian, or your organization.</p>
    <h2>3. Teams, rooms, and invitations</h2>
    <p>Room and organization owners and managers control access, roles, shared content, and invitations for their teams. Invitation links can grant access to a room; share them only with people you intend to invite. A manager may approve, restrict, or remove access in accordance with the service’s controls. Do not use another person’s invitation or account without authorization.</p>
    <h2>4. Your content and permissions</h2>
    <p>You keep ownership of content you submit, including song details, lyrics, chord charts, notes, and organization materials. You give PRAISELY permission to host, copy, format, transmit, and display that content as needed to provide the features you use. When you place content in a shared room or organization, you authorize its available members and presenters to access and use it for that workspace.</p>
    <p>You are responsible for having the rights and permissions needed for content you add or share, including lyrics, arrangements, recordings, images, names, and logos. Do not upload or share content that infringes another person’s rights, breaks the law, or violates a license or agreement. PRAISELY does not grant you a license to third-party songs or materials.</p>
    <h2>5. Acceptable use</h2>
    <p>Do not disrupt the service, bypass access controls, probe or attack accounts or systems, distribute malware, misuse invitations, or use PRAISELY to harass or unlawfully expose another person’s information. Do not misrepresent your identity or your authority to manage a team.</p>
    <h2>6. Live presentations</h2>
    <p>Live synchronization depends on device, browser, network, and service availability. Hosts and musicians should verify song order, lyrics, chords, and other presentation details before relying on them during a service. PRAISELY is a collaboration aid and does not guarantee that every device will remain synchronized or available.</p>
    <h2>7. Privacy</h2>
    <p>The <Link to="/privacy">Data Privacy Policy</Link> explains what personal information PRAISELY processes, why it is used, and how to make a privacy request. Workspace information may be visible to the members and managers who have access to that workspace. Private song notes and personal display settings are account-specific.</p>
    <h2>8. Third-party services</h2>
    <p>PRAISELY relies on services such as Supabase for account authentication, database, and live updates, and may rely on a separate hosting provider for the app. Those providers process information as needed to operate their services under their own terms and privacy documents. PRAISELY is not responsible for third-party services outside its control.</p>
    <h2>9. Availability, suspension, and ending use</h2>
    <p>We may update, pause, or discontinue features. We may restrict or suspend access when reasonably needed to protect users or the service, address misuse, or meet a legal obligation. You may stop using PRAISELY at any time. Account deactivation may suspend sign-in and does not necessarily delete account data; use the privacy contact below to request access, correction, or deletion where available under applicable law.</p>
    <h2>10. Disclaimers and liability</h2>
    <p>PRAISELY is provided as available. To the extent permitted by law, we make no promise that it will be uninterrupted, error-free, or suitable for every purpose. Nothing in these Terms excludes a right or remedy that cannot legally be excluded. To the extent the law permits, PRAISELY and its operator are not liable for indirect or consequential loss arising from use of the service.</p>
    <h2>11. Changes to these Terms</h2>
    <p>We may revise these Terms when the service or applicable requirements change. We will update the date above and provide notice in the service when a change materially affects users. Continued use after a change takes effect means you accept the revised Terms, where that acceptance is valid under applicable law.</p>
    <h2>12. Operator and contact</h2>
    <p>PRAISELY operator: <strong>[Add the operator’s full legal name and address]</strong>.</p>
    <p>Questions about these Terms: <strong>[Add a monitored PRAISELY contact email]</strong>.</p>
    <p>Governing law and dispute venue: <strong>[Confirm and add the operator’s governing law and venue]</strong>, subject to mandatory rights and protections that apply to you.</p>
  </LegalLayout>
}

export function PrivacyPage() {
  return <LegalLayout title="Data Privacy Policy" label="PRIVACY">
    <p>This policy describes how PRAISELY handles information when you use its worship-team songbook and presentation features. It is written for the current app functionality and should be updated when the app, its providers, or its data practices change.</p>
    <h2>1. Who is responsible</h2>
    <p>Personal information controller: <strong>[Add the PRAISELY operator’s full legal name and address]</strong>.</p>
    <p>Privacy contact: <strong>[Add a monitored privacy contact email]</strong>. Do not include passwords, invitation tokens, or other secrets in a privacy request.</p>
    <h2>2. Information PRAISELY processes</h2>
    <ul>
      <li><strong>Account and profile:</strong> email address and authentication identifiers; name and display name; optional phone number, avatar URL, and instrument or ministry role.</li>
      <li><strong>Songbook content:</strong> song titles, artists, composers, keys, tempo, descriptions, copyright information, lyrics and chord charts, sections, playlists, and saved templates.</li>
      <li><strong>Team workspaces:</strong> organization and room names and settings, membership and role information, service dates, invitations, approval status, and shared playlist content.</li>
      <li><strong>Presentation activity:</strong> session membership, host and participant roles, join and leave times, presentation position and status, and workspace activity needed for team administration.</li>
      <li><strong>Personal settings:</strong> display preferences such as font size, chord visibility, transposition, theme, scrolling, screen wake, and orientation; private song notes.</li>
      <li><strong>Technical information:</strong> authentication/session data and information processed by Supabase and the selected app host to deliver, secure, and troubleshoot the service. Their systems may create their own operational logs.</li>
    </ul>
    <p>An instrument or ministry role, when combined with a worship-team workspace, may reveal religious association or beliefs. Provide only information you are comfortable sharing with the people who can see your profile or workspace.</p>
    <h2>3. How information is used</h2>
    <ul>
      <li>create and secure accounts, authenticate users, and recover access;</li>
      <li>save songs, profiles, rooms, organizations, playlists, and preferences;</li>
      <li>share workspace content with authorized members and synchronize live presentations;</li>
      <li>create, validate, expire, and revoke room invitations;</li>
      <li>respond to support requests, prevent misuse, investigate security issues, and maintain the service; and</li>
      <li>meet applicable legal obligations and establish, exercise, or defend legal claims.</li>
    </ul>
    <p>PRAISELY currently has no in-app payment or advertising feature. We do not sell personal information.</p>
    <h2>4. Legal grounds</h2>
    <p>Where Philippine law applies, PRAISELY will process personal information only on a lawful basis permitted by the Data Privacy Act of 2012, such as providing a service you request, consent where required, a legitimate interest that does not override your rights, or a legal obligation. Sensitive personal information, including information that may reveal religious affiliation, requires an applicable legal basis and appropriate safeguards. The specific basis depends on the information and purpose.</p>
    <h2>5. Who can receive information</h2>
    <p>Workspace information is available to the members and managers whose access is enabled by your room or organization settings. Supabase provides authentication, database, and real-time services. The app’s hosting provider serves the web app and may process technical request data. PRAISELY may disclose information when needed to protect users or the service, comply with law, or respond to valid legal process. We do not give workspace members access to your private song notes or personal display preferences through the app.</p>
    <h2>6. Storage and international processing</h2>
    <p>Account and workspace data is stored in the Supabase project configured for PRAISELY. The project’s selected region and the hosting provider’s infrastructure determine where data is processed. Third-party providers may process or support systems from other countries. The operator must confirm the configured regions and provider terms before launch and apply safeguards required by applicable law.</p>
    <h2>7. Retention and account deactivation</h2>
    <p>PRAISELY keeps information while it is needed to provide the service, administer a workspace, protect security, resolve disputes, or meet legal requirements. A room or organization may retain shared content and session history for its members after your participation changes. Deactivating an account suspends sign-in; it is not the same as deleting all information. You may request deletion or blocking using the privacy contact above, subject to applicable exceptions and the rights of other workspace members. Backups and security records may take additional time to expire.</p>
    <h2>8. Security</h2>
    <p>PRAISELY uses account authentication, workspace access controls, and database access policies to limit access. No online service can guarantee absolute security. Keep your password and invitation links private and tell the operator if you suspect unauthorized access.</p>
    <h2>9. Your privacy rights</h2>
    <p>Depending on applicable law, you may have rights to be informed, access or obtain a copy of your information, correct inaccurate information, object to or limit certain processing, request erasure or blocking, withdraw consent where consent is the basis, and request data portability where available. You may also complain to the relevant privacy regulator. In the Philippines, the National Privacy Commission provides information about data-subject rights at <a href="https://privacy.gov.ph/data-subject-rights/" target="_blank" rel="noreferrer">privacy.gov.ph/data-subject-rights</a>. Contact the privacy email above to make a request. We may need to verify your identity and may explain if a legal exception applies.</p>
    <h2>10. Children</h2>
    <p>PRAISELY is a collaboration tool for worship teams and is not designed to solicit personal information from children. If you believe a child’s information was added without appropriate authorization, contact the privacy contact above.</p>
    <h2>11. Changes</h2>
    <p>We will update this policy when our data practices, providers, features, or legal requirements change. We will revise the date above and provide notice in the service when a change materially affects users.</p>
  </LegalLayout>
}
