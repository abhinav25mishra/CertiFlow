import { useState } from 'react'
import type { FormEvent } from 'react'
import { supabase } from '../../lib/supabase'

export default function PasswordSettings() {
  const [current, setCurrent] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return

    setError('')
    setSuccess('')

    if (password.length < 12) {
      setError('Use at least 12 characters.')
      return
    }

    if (password !== confirm) {
      setError('New passwords do not match.')
      return
    }

    if (current === password) {
      setError('Choose a different password.')
      return
    }

    setBusy(true)

    try {
      const { error: authError } = await supabase.auth.updateUser({
        password,
        current_password: current,
      })

      if (authError) {
        throw new Error(
          'Password change failed. Check your current password or sign in again.'
        )
      }

      setCurrent('')
      setPassword('')
      setConfirm('')
      setSuccess('Password changed successfully.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password change failed.')
    } finally {
      setBusy(false)
    }
  }

  const inputClass =
    'w-full rounded-xl border border-slate-200 px-4 py-3 text-sm'

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="mb-5 font-semibold">Change password</h2>

      <form onSubmit={changePassword} className="space-y-4 max-w-xl">
        <label className="block space-y-2">
          <span className="text-sm font-medium">Current password</span>
          <input type="password" required autoComplete="current-password"
            className={inputClass} value={current} disabled={busy}
            onChange={e => setCurrent(e.target.value)} />
        </label>

        <label className="block space-y-2">
          <span className="text-sm font-medium">New password</span>
          <input type="password" required minLength={12} autoComplete="new-password"
            className={inputClass} value={password} disabled={busy}
            onChange={e => setPassword(e.target.value)} />
        </label>

        <label className="block space-y-2">
          <span className="text-sm font-medium">Confirm new password</span>
          <input type="password" required minLength={12} autoComplete="new-password"
            className={inputClass} value={confirm} disabled={busy}
            onChange={e => setConfirm(e.target.value)} />
        </label>

        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        {success && <p role="status" className="text-sm text-emerald-600">{success}</p>}

        <button type="submit" disabled={busy}
          className="rounded-xl bg-indigo-600 px-5 py-3 text-sm font-medium text-white disabled:opacity-50">
          {busy ? 'Updating...' : 'Change password'}
        </button>
      </form>
    </section>
  )
}
