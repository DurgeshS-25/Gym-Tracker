import { NavLink, Outlet } from 'react-router'
import type { ReactNode } from 'react'

// Shell for every logged-in screen: page content + a fixed bottom tab bar.
// Rendered inside <RequireAuth />, so it only shows once login + profile are OK.

type Tab = { to: string; label: string; icon: ReactNode }

const TABS: Tab[] = [
  { to: '/', label: 'Today', icon: <Icon d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" /> },
  { to: '/calendar', label: 'Calendar', icon: <Icon d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4" /> },
  { to: '/progress', label: 'Progress', icon: <Icon d="M4 20V10M10 20V4M16 20v-7M22 20H2" /> },
  { to: '/week', label: 'Week', icon: <Icon d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" /> },
  { to: '/feed', label: 'Feed', icon: <Icon d="M4 4h16v16H4zM4 16l5-5 4 4 3-3 4 4M15 8.5h.01" /> },
  { to: '/settings', label: 'Settings', icon: <Icon d="M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4" /> },
]

export default function AppLayout() {
  return (
    <div className="min-h-dvh pb-[calc(4.5rem+env(safe-area-inset-bottom))]">
      <Outlet />

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-10 border-t border-border bg-card/95 backdrop-blur pb-[env(safe-area-inset-bottom)]"
      >
        <ul className="mx-auto grid max-w-[480px] grid-cols-6">
          {TABS.map((t) => (
            <li key={t.to}>
              <NavLink
                to={t.to}
                end={t.to === '/'}
                className={({ isActive }) =>
                  `flex min-h-14 flex-col items-center justify-center gap-0.5 text-[0.68rem] font-medium no-underline transition-colors ${
                    isActive ? 'text-accent' : 'text-muted hover:text-text'
                  }`
                }
              >
                {t.icon}
                {t.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}

function Icon({ d }: { d: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  )
}
