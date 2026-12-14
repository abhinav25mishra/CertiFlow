import { useState, lazy, Suspense } from 'react'
import {
  readSession,
  writeSession,
} from '../utils/session-storage'
import type { User } from '@supabase/supabase-js'
import {
  Award, LayoutDashboard, CalendarDays,
  LayoutTemplate, Users, FileSpreadsheet,
  FileBadge, Send, History, Settings,
  LogOut, Menu, X, ShieldCheck,
  ChevronRight, LoaderCircle, FolderOpen
} from 'lucide-react'
import { signOutAdmin } from '../services/auth.service'
import DashboardOverview from '../components/dashboard/DashboardOverview'
const EventsPage = lazy(() => import('./EventsPage'))
const CategoriesPage = lazy(() => import('./CategoriesPage'))
const TemplatesPage = lazy(() => import('./TemplatesPage'))
const ImportExcelPage = lazy(() => import('./ImportExcelPage'))
const RecipientsPage = lazy(() => import('./RecipientsPage'))
const HistoryPage = lazy(() => import('./HistoryPage'))
const CertificatesPage = lazy(() => import('./CertificatesPage'))
const DistributionPage = lazy(() => import('./DistributionPage'))
const SettingsPage = lazy(() => import('./SettingsPage'))

const navigation = [
  { label: 'Dashboard', icon: LayoutDashboard },
  { label: 'Events', icon: CalendarDays },
  { label: 'Categories', icon: Users },
  { label: 'Templates', icon: LayoutTemplate },
  { label: 'Recipients', icon: Users },
  { label: 'Import Excel', icon: FileSpreadsheet },
  { label: 'Certificates', icon: FileBadge },
  { label: 'Distribution', icon: Send },
  { label: 'History', icon: History },
  { label: 'Settings', icon: Settings },
]

export default function DashboardPage({ user }: { user: User }) {
  const pageStorageKey = `navigation:${user.id}`

  const allowedPages = [
    'Dashboard',
    'Events',
    'Categories',
    'Templates',
    'Recipients',
    'Import Excel',
    'Certificates',
    'Distribution',
    'History',
    'Settings',
  ]

  const [page, updatePage] = useState(() => {
    const saved = readSession<string>(pageStorageKey)

    return saved && allowedPages.includes(saved)
      ? saved
      : 'Dashboard'
  })

  function setPage(nextPage: string) {
    if (!allowedPages.includes(nextPage)) return

    updatePage(nextPage)
    writeSession(pageStorageKey, nextPage)
  }
  const [menuOpen, setMenuOpen] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)
  const [error, setError] = useState('')

  async function handleLogout() {
    setLoggingOut(true)
    setError('')

    try {
      await signOutAdmin()
    } catch {
      setError('Unable to sign out. Please try again.')
    } finally {
      setLoggingOut(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">

      {menuOpen && (
        <button
          aria-label="Close navigation"
          onClick={() => setMenuOpen(false)}
          className="fixed inset-0 z-30 bg-black/50 lg:hidden"
        />
      )}

      <aside className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-slate-950 text-white transition-transform lg:translate-x-0 ${
        menuOpen ? 'translate-x-0' : '-translate-x-full'
      }`}>

        <div className="flex h-20 items-center gap-3 px-6">
          <div className="rounded-xl bg-indigo-600 p-2.5">
            <Award size={26} />
          </div>

          <span className="text-xl font-bold">
            Certi<span className="text-indigo-400">Flow</span>
          </span>

          <button
            aria-label="Close menu"
            onClick={() => setMenuOpen(false)}
            className="ml-auto text-slate-400 lg:hidden"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4">
          <p className="mb-4 px-3 text-[10px] font-semibold tracking-widest text-slate-500">
            WORKSPACE
          </p>

          <nav className="space-y-1">
            {navigation.map(({ label, icon: Icon }) => (
              <button
                key={label}
                aria-current={page === label ? 'page' : undefined}
                onClick={() => {
                  setPage(label)
                  setMenuOpen(false)
                }}
                className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm transition ${
                  page === label
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon size={19} />
                {label}
              </button>
            ))}
          </nav>
        </div>

        <div className="border-t border-slate-800 p-4">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-500/20 font-semibold text-indigo-300">
              A
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium">Administrator</p>
              <p className="truncate text-xs text-slate-500">
                {user.email}
              </p>
            </div>
          </div>

          <button
            onClick={handleLogout}
            disabled={loggingOut}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 py-2.5 text-sm text-slate-300 hover:bg-slate-800 disabled:opacity-50"
          >
            {loggingOut
              ? <LoaderCircle size={16} className="animate-spin" />
              : <LogOut size={16} />}
            {loggingOut ? 'Signing out...' : 'Sign out'}
          </button>
        </div>

      </aside>

      <div className="lg:ml-64">

        <header className="flex h-20 items-center justify-between border-b border-slate-200 bg-white px-5 sm:px-8">

          <div className="flex items-center gap-3">
            <button
              aria-label="Open menu"
              onClick={() => setMenuOpen(true)}
              className="lg:hidden"
            >
              <Menu size={24} />
            </button>

            <span className="text-sm text-slate-500">Workspace</span>
            <ChevronRight size={15} className="text-slate-400" />
            <span className="text-sm font-semibold">{page}</span>
          </div>

          <div className="flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">
            <ShieldCheck size={16} />
            <span className="hidden sm:inline">Verified Admin</span>
          </div>

        </header>

        <main className="p-5 sm:p-8">

          {error && (
            <div role="alert" className="mb-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">
              {error}
            </div>
          )}

          <Suspense fallback={
            <div className="flex items-center justify-center gap-3 py-20 text-slate-500">
              <LoaderCircle className="animate-spin text-indigo-600" />
              Loading workspace...
            </div>
          }>
          {page === 'Dashboard' ? (
            <DashboardOverview onNavigate={setPage} />
          ) : page === 'Settings' ? (
            <SettingsPage email={user.email ?? ''} />
          ) : page === 'Distribution' ? (
            <DistributionPage userId={user.id} />
          ) : page === 'Certificates' ? (
            <CertificatesPage userId={user.id} />
          ) : page === 'History' ? (
            <HistoryPage userId={user.id} />
          ) : page === 'Recipients' ? (
            <RecipientsPage userId={user.id} />
          ) : page === 'Import Excel' ? (
            <ImportExcelPage userId={user.id} />
          ) : page === 'Templates' ? (
            <TemplatesPage />
          ) : page === 'Categories' ? (
            <CategoriesPage />
          ) : page === 'Events' ? (
            <EventsPage />
          ) : (
            <section>
              <h1 className="text-3xl font-bold">{page}</h1>
              <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-sm">
                <FolderOpen size={42} className="mx-auto text-indigo-400" />
                <h2 className="mt-5 text-lg font-semibold">
                  Module awaiting integration
                </h2>
                <p className="mt-2 text-sm text-slate-500">
                  This module will be connected in the upcoming development stages.
                </p>
              </div>
            </section>
          )}

          </Suspense>

          <footer className="mt-10 text-center text-xs text-slate-400">
            CertiFlow · Administrative Workspace · Development v0.2.0
          </footer>

        </main>
      </div>
    </div>
  )
}
