import { useState } from 'react'
import type { FormEvent } from 'react'
import {
  Award, ShieldCheck, Eye, EyeOff,
  Mail, LockKeyhole, ArrowRight,
  FileSpreadsheet, Send, Sparkles,
  LoaderCircle, AlertCircle
} from 'lucide-react'
import { signInAdmin } from '../services/auth.service'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (loading) return

    setError('')
    setLoading(true)

    try {
      await signInAdmin(email, password)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to sign in. Please try again.'
      )
    } finally {
      setPassword('')
      setLoading(false)
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 text-white lg:grid lg:grid-cols-2">

      {/* Branding section */}
      <section className="relative hidden overflow-hidden border-r border-slate-800 lg:flex lg:flex-col lg:justify-between p-12 xl:p-16">
        <div className="absolute inset-0 bg-gradient-to-br from-indigo-950/60 via-slate-950 to-slate-950" />

        <div className="relative flex items-center gap-3">
          <div className="rounded-2xl bg-indigo-600 p-3 shadow-lg shadow-indigo-500/30">
            <Award size={28} />
          </div>
          <span className="text-2xl font-bold tracking-tight">
            Certi<span className="text-indigo-400">Flow</span>
          </span>
        </div>

        <div className="relative max-w-xl">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-4 py-2 text-xs text-indigo-300">
            <Sparkles size={14} />
            SMART CERTIFICATE MANAGEMENT
          </div>

          <h1 className="text-5xl font-bold leading-tight tracking-tight xl:text-6xl">
            Certificates made
            <span className="block text-indigo-400">
              effortless.
            </span>
          </h1>

          <p className="mt-6 text-lg leading-relaxed text-slate-400">
            Create, personalize and distribute professional
            certificates from one powerful and secure workspace.
          </p>

          <div className="mt-10 space-y-5">
            {[
              { icon: FileSpreadsheet, text: 'Intelligent Excel automation' },
              { icon: Award, text: 'Category-based certificate generation' },
              { icon: Send, text: 'Bulk and selective distribution' },
              { icon: ShieldCheck, text: 'Protected administrator access' },
            ].map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center gap-4">
                <div className="rounded-xl bg-indigo-500/10 p-3 text-indigo-400">
                  <Icon size={20} />
                </div>
                <span className="text-sm text-slate-300">
                  {text}
                </span>
              </div>
            ))}
          </div>
        </div>

        <p className="relative text-xs text-slate-500">
          CertiFlow — Automated Certificate Management
        </p>
      </section>

      {/* Login section */}
      <section className="flex min-h-screen items-center justify-center px-6 py-12 sm:px-12">

        <div className="w-full max-w-md">

          <div className="mb-10 flex items-center gap-3 lg:hidden">
            <div className="rounded-xl bg-indigo-600 p-3">
              <Award size={25} />
            </div>
            <span className="text-2xl font-bold">
              Certi<span className="text-indigo-400">Flow</span>
            </span>
          </div>

          <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-7 shadow-2xl sm:p-10">

            <div className="mb-6 inline-flex rounded-2xl bg-indigo-500/10 p-4 text-indigo-400">
              <LockKeyhole size={28} />
            </div>

            <h2 className="text-3xl font-bold tracking-tight">
              Welcome back
            </h2>

            <p className="mt-2 text-sm text-slate-400">
              Sign in to your administrative workspace.
            </p>

            <form onSubmit={handleSubmit} className="mt-8 space-y-5">

              {error && (
                <div role="alert" className="flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300">
                  <AlertCircle size={18} className="shrink-0" />
                  {error}
                </div>
              )}

              <div>
                <label htmlFor="email" className="mb-2 block text-sm font-medium text-slate-300">
                  Email address
                </label>

                <div className="relative">
                  <Mail size={18} className="absolute left-4 top-4 text-slate-500" />

                  <input
                    id="email"
                    type="email"
                    autoComplete="username"
                    required
                    disabled={loading}
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="admin@example.com"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 py-3.5 pl-12 pr-4 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="password" className="mb-2 block text-sm font-medium text-slate-300">
                  Password
                </label>

                <div className="relative">
                  <LockKeyhole size={18} className="absolute left-4 top-4 text-slate-500" />

                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    disabled={loading}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 py-3.5 pl-12 pr-12 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                  />

                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-4 text-slate-500 hover:text-white"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-3 rounded-xl bg-indigo-600 py-3.5 text-sm font-semibold transition hover:bg-indigo-500 disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <LoaderCircle size={18} className="animate-spin" />
                    Verifying credentials...
                  </>
                ) : (
                  <>
                    Sign in
                    <ArrowRight size={18} />
                  </>
                )}
              </button>

            </form>

            <div className="mt-7 flex items-center justify-center gap-2 border-t border-slate-800 pt-6 text-xs text-slate-400">
              <ShieldCheck size={16} className="text-emerald-400" />
              Authorized administrator only
            </div>

          </div>

          <p className="mt-8 text-center text-xs text-slate-500">
            CertiFlow · Secure Administrative Portal
          </p>

        </div>
      </section>
    </main>
  )
}
