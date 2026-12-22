import { useEffect, useState, type ReactNode } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { signOut } from 'firebase/auth'
import { ColorSchemeToggle } from './ColorSchemeToggle'
import { auth } from '../lib/firebase'
import { fetchEmergencyReports } from '../api/emergency'
import { useAuth } from '../context/AuthContext'
import { EmergencyAlert } from './EmergencyAlert'
import { ForcePasswordChange } from './ForcePasswordChange'

type IconName = 'overview' | 'emergency' | 'announcements' | 'events' | 'locations' | 'users' | 'groups' | 'tags' | 'contacts' | 'matrix' | 'activity' | 'appearance' | 'quiz' | 'play'

const navSections = [
  {
    label: 'Arbeitsbereich',
    items: [
      { to: '/admin/overview', label: 'Übersicht', icon: 'overview', roles: ['miniteam', 'leader', 'admin'] },
      { to: '/admin/emergency', label: 'Notfälle', icon: 'emergency', roles: ['malteser', 'miniteam', 'admin'] },
    ],
  },
  {
    label: 'Inhalte',
    items: [
      { to: '/admin/announcements', label: 'Ankündigungen', icon: 'announcements', roles: ['miniteam', 'leader', 'admin'] },
      { to: '/admin/events', label: 'Veranstaltungen', icon: 'events', roles: ['miniteam', 'leader', 'admin'] },
    ],
  },
  {
    label: 'Quiz',
    items: [
      { to: '/admin/quiz-tour', label: 'Quiz-Tour', icon: 'quiz', roles: ['miniteam', 'admin'] },
      { to: '/admin/quiz-spielen', label: 'Quiz spielen', icon: 'play', roles: ['participant', 'leader', 'miniteam', 'malteser', 'admin'] },
    ],
  },
  {
    label: 'Organisation',
    items: [
      { to: '/admin/users', label: 'Nutzende', icon: 'users', roles: ['miniteam', 'admin'] },
      { to: '/admin/groups', label: 'Gruppen', icon: 'groups', roles: ['miniteam', 'admin'] },
      { to: '/admin/tags', label: 'Tags', icon: 'tags', roles: ['miniteam', 'admin'] },
      { to: '/admin/contacts', label: 'Kontakte', icon: 'contacts', roles: ['miniteam', 'admin'] },
      { to: '/admin/matrix', label: 'Matrix-Räume', icon: 'matrix', roles: ['miniteam', 'admin'] },
    ],
  },
  {
    label: 'Administration',
    items: [
      { to: '/admin/activity', label: 'Aktivitätsprotokoll', icon: 'activity', roles: ['admin'] },
      { to: '/admin/appearance', label: 'Darstellung', icon: 'appearance', roles: ['miniteam'], dioceseAdminOnly: true },
    ],
  },
] as const

const roleLabels = {
  participant: 'Teilnehmer/in',
  leader: 'Gruppenleitung',
  miniteam: 'Miniteam',
  malteser: 'Malteser',
  admin: 'Administration',
} as const

function Icon({ name, className = 'h-[18px] w-[18px]' }: { name: IconName; className?: string }) {
  const paths: Record<IconName, ReactNode> = {
    overview: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="2" />
        <rect x="14" y="3" width="7" height="7" rx="2" />
        <rect x="3" y="14" width="7" height="7" rx="2" />
        <rect x="14" y="14" width="7" height="7" rx="2" />
      </>
    ),
    emergency: <path d="M13 2 4.7 13h6.8l-.5 9L19.3 11h-6.8L13 2Z" />,
    announcements: (
      <>
        <path d="m4 13 1.2 5.2a2 2 0 0 0 2 1.6h.9a2 2 0 0 0 1.9-2.6L9 14" />
        <path d="M4 13h3l9 4V5L7 9H4a2 2 0 0 0-2 2 2 2 0 0 0 2 2Z" />
        <path d="M20 8.5a4 4 0 0 1 0 5" />
      </>
    ),
    events: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="3" />
        <path d="M8 3v4M16 3v4M3 10h18" />
        <path d="m8 15 2 2 5-5" />
      </>
    ),
    locations: (
      <>
        <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" />
        <circle cx="12" cy="10" r="2.5" />
      </>
    ),
    users: (
      <>
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8" />
      </>
    ),
    groups: (
      <>
        <circle cx="9" cy="8" r="3" />
        <path d="M3.5 20v-1.5A4.5 4.5 0 0 1 8 14h2a4.5 4.5 0 0 1 4.5 4.5V20" />
        <circle cx="17.5" cy="7.5" r="2.5" />
        <path d="M16 13h1.5a4 4 0 0 1 4 4v1" />
      </>
    ),
    tags: (
      <>
        <path d="M3 12V4.5A1.5 1.5 0 0 1 4.5 3H12l9 9-8.5 8.5a1.5 1.5 0 0 1-2.1 0L3 12Z" />
        <circle cx="8" cy="8" r="1.5" />
      </>
    ),
    contacts: (
      <>
        <rect x="4" y="3" width="16" height="18" rx="3" />
        <circle cx="12" cy="10" r="2.5" />
        <path d="M7.5 17a4.5 4.5 0 0 1 9 0M2 8h2M2 12h2M2 16h2" />
      </>
    ),
    matrix: (
      <>
        <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" />
        <path d="M8.5 11h7M8.5 14h4" />
      </>
    ),
    appearance: (
      <>
        <path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.8-.9 1.8-1.8 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-1 .8-1.8 1.8-1.8H16a5 5 0 0 0 5-5c0-3.9-4-7-9-7Z" />
        <circle cx="7.5" cy="11" r="1" />
        <circle cx="10" cy="7" r="1" />
        <circle cx="15" cy="7" r="1" />
      </>
    ),
    quiz: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6" />
        <path d="M12 17.5h.01" />
      </>
    ),
    play: (
      <>
        <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" />
        <path d="m10.5 7.5 4 2.5-4 2.5v-5Z" />
      </>
    ),
    activity: (
      <>
        <path d="M9 4h6M9 8h6M9 12h3" />
        <path d="M6 2h12a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Z" />
        <path d="m14.5 16 1.5 1.5 3-3" />
      </>
    ),
  }

  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  )
}

export function Layout() {
  const { appUser } = useAuth()
  const { pathname } = useLocation()
  const role = appUser?.role ?? 'participant'
  const canSeeEmergencies = role === 'malteser' || role === 'miniteam' || role === 'admin'
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const { data: emergencyReports = [] } = useQuery({
    queryKey: ['emergency'],
    queryFn: fetchEmergencyReports,
    refetchInterval: 15_000,
    refetchIntervalInBackground: true,
    enabled: canSeeEmergencies,
  })
  const activeEmergencyCount = emergencyReports.filter(report => report.status !== 'resolved').length

  useEffect(() => {
    if (!mobileMenuOpen) return

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileMenuOpen(false)
    }

    document.addEventListener('keydown', closeOnEscape)
    return () => document.removeEventListener('keydown', closeOnEscape)
  }, [mobileMenuOpen])

  if (appUser?.mustChangePassword) {
    return <ForcePasswordChange />
  }

  const visibleSections = navSections
    .map(section => ({
      ...section,
      items: section.items.filter(item =>
        (item.roles as readonly string[]).includes(role) &&
        (!('dioceseAdminOnly' in item) || appUser?.isDioceseAdmin === true),
      ),
    }))
    .filter(section => section.items.length > 0)

  const currentItem = visibleSections.flatMap(section => section.items).find(item => pathname.startsWith(item.to))
  const initials = appUser?.name
    ?.split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0]?.toUpperCase())
    .join('') || 'R'
  const firstName = appUser?.name?.trim().split(/\s+/)[0]

  return (
    <div className="flex min-h-dvh bg-canvas">
      <EmergencyAlert />

      <button
        type="button"
        className={`fixed inset-0 z-20 bg-black/40 transition-opacity duration-200 lg:hidden ${
          mobileMenuOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
        onClick={() => setMobileMenuOpen(false)}
        aria-label="Menü schließen"
        tabIndex={mobileMenuOpen ? 0 : -1}
      />

      <aside
        className={`admin-sidebar fixed inset-y-0 left-0 z-30 flex w-[272px] shrink-0 flex-col border-r border-hairline bg-canvas-soft  transition-transform duration-200 [transition-timing-function:cubic-bezier(0.32,0.72,0,1)] lg:sticky lg:top-0 lg:h-dvh lg:translate-x-0 lg:shadow-none ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        aria-label="Hauptnavigation"
      >
        <div className="flex items-center justify-between px-6 pb-3 pt-[calc(1rem+env(safe-area-inset-top,0px))] lg:h-[72px] lg:pb-0 lg:pt-0">
          <div className="flex min-w-0 items-center gap-3">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary text-on-primary">
              <span className="font-display text-[20px] leading-none">✞</span>
            </div>
            <div className="min-w-0">
              <p className="text-[19px] font-semibold leading-none text-ink">Rom 2028</p>
              <p className="mt-1 text-[12px] font-normal text-muted">
                {role === 'malteser' ? 'Malteser Einsatz' : 'Administration'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-strong hover:text-ink lg:hidden"
            aria-label="Menü schließen"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto overscroll-contain px-4 pb-4 pt-3">
          {visibleSections.map((section, sectionIndex) => (
            <div key={section.label} className={sectionIndex > 0 ? 'mt-6' : ''}>
              <p className="mb-2 px-3 text-[12px] font-semibold text-muted-soft">
                {section.label}
              </p>
              <div className="space-y-0.5">
                {section.items.map(item => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) => {
                      const hasEmergency = item.icon === 'emergency' && activeEmergencyCount > 0

                      return `group flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 text-[14px] font-medium transition-[background-color,color,transform] duration-150 active:scale-[0.98] ${
                        hasEmergency
                          ? 'bg-red-50 text-red-700 hover:bg-red-100'
                          : isActive
                            ? 'bg-primary/10 text-primary'
                            : 'text-ink-nav hover:bg-band hover:text-ink'
                      }`
                    }}
                  >
                    {() => (
                      <>
                        <Icon name={item.icon} className="h-5 w-5 shrink-0" />
                        <span className="truncate">{item.label}</span>
                        {item.icon === 'emergency' && activeEmergencyCount > 0 ? (
                          <span
                            className="emergency-nav-count ml-auto grid min-w-6 place-items-center rounded-full bg-red-600 px-1.5 py-0.5 text-[11px] font-semibold leading-5 text-white"
                            aria-label={`${activeEmergencyCount} offene Notfälle`}
                          >
                            {activeEmergencyCount}
                          </span>
                        ) : null}
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] lg:pb-4">
          <div className="rounded-2xl border border-hairline bg-canvas p-3">
            <div className="mb-3 flex items-center gap-3 px-1 lg:hidden">
              <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary text-[12px] font-semibold text-on-primary">
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-semibold text-ink">{appUser?.name || 'Rom 2028'}</p>
                <p className="truncate text-[12px] text-muted">{roleLabels[role]}</p>
              </div>
            </div>
            <div className="flex items-center justify-between gap-3 px-1">
              <span className="text-[13px] text-muted">Darstellung</span>
              <ColorSchemeToggle />
            </div>
            <button
              type="button"
              onClick={() => signOut(auth)}
              className="mt-3 flex h-9 w-full items-center gap-2 rounded-lg px-2 text-[13px] font-medium text-ink-nav hover:bg-surface hover:text-ink"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M10 17l5-5-5-5M15 12H3M14 3h4a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3h-4" />
              </svg>
              Abmelden
            </button>
          </div>
        </div>
      </aside>

      <main className="min-w-0 flex-1 overflow-auto">
        <div className="sticky top-0 z-10 flex min-h-[57px] items-center gap-3 border-b border-hairline bg-canvas-soft px-4 pt-[env(safe-area-inset-top,0px)] sm:px-6 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="grid h-10 w-10 place-items-center rounded-full text-body hover:bg-hairline-soft hover:text-ink"
            aria-label="Menü öffnen"
            aria-expanded={mobileMenuOpen}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12px] text-ink-nav">Rom 2028</p>
            <p className="truncate text-[15px] font-medium leading-tight text-ink">
              {currentItem?.label || (role === 'malteser' ? 'Malteser Einsatz' : 'Administration')}
            </p>
          </div>
          {canSeeEmergencies && activeEmergencyCount > 0 && (
            <NavLink
              to="/admin/emergency"
              className="relative grid h-10 w-10 shrink-0 place-items-center rounded-full border border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
              aria-label={`${activeEmergencyCount} offene Notfälle ansehen`}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0" />
              </svg>
              <span className="absolute -right-1 -top-1 grid min-w-5 place-items-center rounded-full bg-red-600 px-1 text-[11px] font-semibold leading-5 text-white" aria-hidden="true">
                {activeEmergencyCount}
              </span>
            </NavLink>
          )}
        </div>

        <header className="sticky top-0 z-10 hidden h-[72px] items-center gap-4 border-b border-hairline bg-canvas-soft px-8 lg:flex">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[18px] font-semibold leading-tight text-ink">
              {currentItem?.label || (role === 'malteser' ? 'Malteser Einsatz' : 'Administration')}
            </p>
            <p className="truncate text-[13px] text-muted">
              {firstName ? `Hallo ${firstName}, schön, dass du da bist.` : 'Rom 2028'}
            </p>
          </div>
          {canSeeEmergencies && (
            <NavLink
              to="/admin/emergency"
              className={`relative grid h-10 w-10 shrink-0 place-items-center rounded-full border ${
                activeEmergencyCount > 0
                  ? 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                  : 'border-hairline text-ink-nav hover:bg-band hover:text-ink'
              }`}
              aria-label={activeEmergencyCount > 0 ? `${activeEmergencyCount} offene Notfälle ansehen` : 'Keine offenen Notfälle'}
              title={activeEmergencyCount > 0 ? `${activeEmergencyCount} offene Notfälle` : 'Keine offenen Notfälle'}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0" />
              </svg>
              {activeEmergencyCount > 0 && (
                <span className="absolute -right-1 -top-1 grid min-w-5 place-items-center rounded-full bg-red-600 px-1 text-[11px] font-semibold leading-5 text-white" aria-hidden="true">
                  {activeEmergencyCount}
                </span>
              )}
            </NavLink>
          )}
          <div className="flex shrink-0 items-center gap-3 border-l border-hairline pl-4">
            <div className="grid h-10 w-10 place-items-center rounded-full bg-primary text-[13px] font-semibold text-on-primary" aria-hidden="true">
              {initials}
            </div>
            <div className="hidden min-w-0 xl:block">
              <p className="max-w-[180px] truncate text-[14px] font-semibold text-ink">{appUser?.name || 'Rom 2028'}</p>
              <p className="text-[12px] text-muted">{roleLabels[role]}</p>
            </div>
          </div>
        </header>

        <Outlet />
      </main>
    </div>
  )
}
