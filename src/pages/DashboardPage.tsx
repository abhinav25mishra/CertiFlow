import { useState } from 'react'
import type { User } from '@supabase/supabase-js'
import {
  Award, LayoutDashboard, CalendarDays,
  LayoutTemplate, Users, FileSpreadsheet,
  FileBadge, Send, History, Settings,
  LogOut, Menu, X, ShieldCheck,
  ChevronRight, LoaderCircle, FolderOpen
} from 'lucide-react'
import { signOutAdmin } from '../services/auth.service'

const navigation = [
  { label: 'Dashboard', icon: LayoutDashboard },
  { label: 'Events', icon: CalendarDays },
  { label: 'Templates', icon: LayoutTemplate },
  { label: 'Recipients', icon: Users },
  { label: 'Import Excel', icon: FileSpreadsheet },
  { label: 'Certificates', icon: FileBadge },
  { label: 'Distribution', icon: Send },
  { label: 'History', icon: History },
  { label: 'Settings', icon: Settings },
]

export default function DashboardPage({ user }: { user: User }) {
  const [page, setPage] = useState('Dashboard')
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

          {page === 'Dashboard' ? (
            <>
              <h1 className="text-3xl font-bold tracking-tight">
                Welcome back, Admin
              </h1>

              <p className="mt-2 text-sm text-slate-500">
                Manage your certificate operations from one workspace.
              </p>

              <div className="mt-8 rounded-2xl bg-gradient-to-r from-indigo-700 to-indigo-500 p-7 text-white sm:p-9">
                <p className="mb-3 text-xs font-medium tracking-widest text-indigo-200">
                  CERTIFLOW WORKSPACE
                </p>
                <h2 className="text-2xl font-bold">
                  Your secure certificate workspace is ready.
                </h2>
                <p className="mt-3 max-w-xl text-sm text-indigo-100">
                  Create events, manage certificate designs and
                  personalize certificates for every recipient.
                </p>
              </div>

              <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  { label: 'Total events', icon: CalendarDays },
                  { label: 'Recipients', icon: Users },
                  { label: 'Certificates generated', icon: FileBadge },
                  { label: 'Certificates sent', icon: Send },
                ].map(({ label, icon: Icon }) => (
                  <div key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="mb-4 flex items-center justify-between">
                      <p className="text-xs font-medium text-slate-500">
                        {label}
                      </p>
                      <Icon size={21} className="text-indigo-600" />
                    </div>
                    <p className="text-3xl font-bold">—</p>
                    <p className="mt-2 text-xs text-slate-400">
                      Data module pending
                    </p>
                  </div>
                ))}
              </div>

              <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-lg font-semibold">
                  Quick actions
                </h2>

                <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  {[
                    { label: 'Events', icon: CalendarDays },
                    { label: 'Templates', icon: LayoutTemplate },
                    { label: 'Import Excel', icon: FileSpreadsheet },
                    { label: 'Distribution', icon: Send },
                  ].map(({ label, icon: Icon }) => (
                    <button
                      key={label}
                      onClick={() => setPage(label)}
                      className="flex items-center gap-3 rounded-xl border border-slate-200 p-4 text-left text-sm font-medium transition hover:border-indigo-300 hover:bg-indigo-50"
                    >
                      <Icon size={20} className="text-indigo-600" />
                      {label}
                    </button>
                  ))}
                </div>
              </section>

              <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-lg font-semibold">Recent events</h2>
                <div className="flex flex-col items-center justify-center py-12 text-slate-400">
                  <FolderOpen size={42} />
                  <p className="mt-4 text-sm">Event module awaiting integration</p>
                </div>
              </section>
            </>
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

          <footer className="mt-10 text-center text-xs text-slate-400">
            CertiFlow · Administrative Workspace · Development v0.2.0
          </footer>

        </main>
      </div>
    </div>
  )
}
