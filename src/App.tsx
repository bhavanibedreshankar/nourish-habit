import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import db from './db'
import Onboarding from './features/onboarding/Onboarding'
import PlanTab from './features/plan/PlanTab'
import PantryTab from './features/pantry/PantryTab'
import ChatTab from './features/chat/ChatTab'
import ListsTab from './features/lists/ListsTab'
import ProfileTab from './features/profile/ProfileTab'
import Landing from './features/landing/Landing'
import { Spinner } from './components/ui'

type Tab = 'plan' | 'pantry' | 'chat' | 'lists' | 'profile'

const TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
  {
    id: 'plan',
    label: 'Plan',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="4" width="18" height="17" rx="3" />
        <path d="M3 9h18M8 2v4M16 2v4" />
      </svg>
    ),
  },
  {
    id: 'pantry',
    label: 'Pantry',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 8h16M4 8a2 2 0 0 1-1-3.7l7.9-2.1a4 4 0 0 1 2.2 0L21 4.3A2 2 0 0 1 20 8M5 8v12a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8" />
        <path d="M9 13h6" />
      </svg>
    ),
  },
  {
    id: 'chat',
    label: 'Discover',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 12a8 8 0 0 1-8 8H4l2.5-2.5A8 8 0 1 1 21 12Z" />
        <path d="M9 11h6M9 14.5h3.5" />
      </svg>
    ),
  },
  {
    id: 'lists',
    label: 'Lists',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M8 6h13M8 12h13M8 18h13" />
        <path d="m3 6 1 1 2-2M3 12l1 1 2-2M3 18l1 1 2-2" />
      </svg>
    ),
  },
  {
    id: 'profile',
    label: 'Profile',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5" />
      </svg>
    ),
  },
]

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden>
      <rect width="48" height="48" rx="14" fill="#2f5a34" />
      <path
        d="M24 38c-7 0-12-5-12-12 0-8 6-14 14-14 4 0 8 1 10 2-1 2-2 6-2 9 0 9-4 15-10 15Z"
        fill="#f7f3ea"
      />
      <path d="M24 38c0-10 3-17 10-24" stroke="#2f5a34" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  )
}

export default function App() {
  const [tab, setTab] = useState<Tab>('plan')
  // null = no profile yet (onboarding); undefined = query still loading
  const profile = useLiveQuery(async () => (await db.profile.get('me')) ?? null)
  const loading = profile === undefined

  if (window.location.pathname === '/landing') {
    return <Landing />
  }

  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <Spinner className="text-forest-500" />
      </div>
    )
  }

  if (!profile) {
    return <Onboarding />
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-3xl flex-col">
      {/* Desktop / tablet header */}
      <header className="sticky top-0 z-40 hidden items-center justify-between border-b border-cream-200 bg-cream-100/90 px-6 py-3 backdrop-blur sm:flex">
        <a href="/landing" className="flex items-center gap-2.5">
          <Logo />
          <span className="font-display text-lg font-semibold text-forest-800">Nourish</span>
        </a>
        <nav className="flex gap-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors cursor-pointer ${
                tab === t.id
                  ? 'bg-forest-600 text-cream-50'
                  : 'text-ink-500 hover:bg-cream-200 hover:text-ink-700'
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="flex-1 pb-24 sm:pb-8">
        {tab === 'plan' && <PlanTab profile={profile} goToProfile={() => setTab('profile')} />}
        {tab === 'pantry' && <PantryTab />}
        {tab === 'chat' && <ChatTab profile={profile} goToProfile={() => setTab('profile')} />}
        {tab === 'lists' && <ListsTab />}
        {tab === 'profile' && <ProfileTab profile={profile} />}
      </main>

      {/* Mobile bottom tab bar */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-cream-200 bg-cream-50/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden">
        <div className="flex">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                tab === t.id ? 'text-forest-600' : 'text-ink-300'
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>
      </nav>
    </div>
  )
}
