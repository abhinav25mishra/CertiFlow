import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { LoaderCircle, ShieldAlert } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import LoginPage from '../../pages/LoginPage'
import DashboardPage from '../../pages/DashboardPage'

type AuthState =
  | { status: 'loading' }
  | { status: 'guest' }
  | { status: 'error' }
  | { status: 'authorized'; session: Session }

export default function AuthGate() {
  const [state, setState] = useState<AuthState>({
    status: 'loading',
  })

  useEffect(() => {
    let active = true
    let version = 0

    const { data: { subscription } } =
      supabase.auth.onAuthStateChange((_event, session) => {
        const requestVersion = ++version

        if (!active) return

        if (!session) {
          setState({ status: 'guest' })
          return
        }

        setState({ status: 'loading' })

        window.setTimeout(async () => {
          if (!active || version !== requestVersion) return

          try {
            const { data, error } =
              await supabase.rpc('is_admin')

            if (!active || version !== requestVersion) return

            if (error) {
              setState({ status: 'error' })
              return
            }

            if (data !== true) {
              const result = await supabase.auth.signOut({
                scope: 'local',
              })

              if (result.error && active && version === requestVersion) {
                setState({ status: 'error' })
              }

              return
            }

            setState({
              status: 'authorized',
              session,
            })
          } catch {
            if (active && version === requestVersion) {
              setState({ status: 'error' })
            }
          }
        }, 0)
      })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  if (state.status === 'loading') {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-950 text-white">
        <LoaderCircle size={36} className="animate-spin text-indigo-400" />
        <p className="text-sm text-slate-400">
          Verifying secure session...
        </p>
      </main>
    )
  }

  if (state.status === 'error') {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-950 px-6 text-center text-white">
        <ShieldAlert size={40} className="text-amber-400" />

        <h1 className="text-xl font-semibold">
          Unable to verify access
        </h1>

        <p className="text-sm text-slate-400">
          Check your internet connection and try again.
        </p>

        <button
          onClick={() => window.location.reload()}
          className="rounded-xl bg-indigo-600 px-6 py-3 text-sm font-medium hover:bg-indigo-500"
        >
          Retry
        </button>
      </main>
    )
  }

  if (state.status === 'guest') {
    return <LoginPage />
  }

  return <DashboardPage user={state.session.user} />
}
