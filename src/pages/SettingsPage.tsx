import PasswordSettings from '../components/settings/PasswordSettings'
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'

import { Save, RotateCcw, Mail, ShieldCheck } from 'lucide-react'

import {
  getSettings,
  updateSettings,
} from '../services/settings.service'

import {
  getDistributionConfig,
} from '../services/distribution.service'

import type {
  ApplicationSettings,
  SettingsInput,
} from '../types/settings'

import type { DistributionConfig } from '../types/distribution'

const inputClass =
  'w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100'

const cardClass =
  'rounded-2xl border border-slate-200 bg-white p-6 shadow-sm'

interface Props {
  email: string
}

export default function SettingsPage({ email }: Props) {
  const [saved, setSaved] = useState<ApplicationSettings | null>(null)
  const [draft, setDraft] = useState<SettingsInput | null>(null)
  const [config, setConfig] = useState<DistributionConfig | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    let cancelled = false

    void getSettings()
      .then(data => {
        if (!cancelled) {
          setSaved(data)
          setDraft(data)
        }
      })
      .catch(() => {
        if (!cancelled) setError('Unable to load settings.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    void getDistributionConfig()
      .then(data => {
        if (!cancelled) setConfig(data)
      })
      .catch(() => {
        // Settings remain available if distribution is unavailable.
      })

    return () => { cancelled = true }
  }, [])

  function changeField(key: keyof SettingsInput, value: string) {
    setDraft(previous =>
      previous ? { ...previous, [key]: value } : previous
    )
    setSuccess('')
    setError('')
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!draft || saving) return

    setSaving(true)
    setError('')
    setSuccess('')

    try {
      const result = await updateSettings(draft)
      setSaved(result)
      setDraft(result)
      setSuccess('Settings saved successfully.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed.')
    } finally {
      setSaving(false)
    }
  }

  function reset() {
    setDraft(saved)
    setError('')
    setSuccess('')
  }

  if (loading) return <p>Loading settings...</p>

  if (!draft) return <p role="alert" className="text-red-600">{error}</p>

  return (
    <div className="space-y-6">

      <section className={cardClass}>
        <div className="mb-4 flex items-center gap-2">
          <ShieldCheck className="text-emerald-600" size={20} />
          <h2 className="font-semibold">Administrator profile</h2>
        </div>
        <p className="text-sm text-slate-500">Account email</p>
        <p className="mt-1 font-medium break-all">{email}</p>
        <p className="mt-3 text-sm text-emerald-600">
          Verified administrator
        </p>
      </section>

      <PasswordSettings />

      <form onSubmit={save} className="space-y-6">
        <fieldset disabled={saving} className="space-y-6">

          <section className={cardClass}>
            <h2 className="mb-5 font-semibold">Organization settings</h2>

            <label className="block space-y-2">
              <span className="text-sm font-medium">Organization name</span>
              <input
                className={inputClass}
                value={draft.organization_name}
                maxLength={150}
                required
                onChange={e => changeField('organization_name', e.target.value)}
              />
            </label>
          </section>

          <section className={cardClass}>
            <div className="mb-5 flex items-center gap-2">
              <Mail className="text-indigo-600" size={20} />
              <h2 className="font-semibold">Email settings</h2>
            </div>

            <div className="space-y-5">
              <label className="block space-y-2">
                <span className="text-sm font-medium">Sender display name</span>
                <input
                  className={inputClass}
                  value={draft.sender_name}
                  maxLength={100}
                  required
                  onChange={e => changeField('sender_name', e.target.value)}
                />
              </label>

              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-sm font-medium">Configured sender email</p>
                <p className="mt-2 text-sm break-all">
                  {config?.senderEmail ?? 'Not configured'}
                </p>
                <p className="mt-2 text-xs text-slate-500">
                  {config?.providerConfigured
                    ? 'Email provider credentials configured'
                    : 'Email provider not configured'}
                </p>
              </div>

              <label className="block space-y-2">
                <span className="text-sm font-medium">Default email subject</span>
                <input
                  className={inputClass}
                  value={draft.email_subject}
                  maxLength={200}
                  required
                  onChange={e => changeField('email_subject', e.target.value)}
                />
              </label>

              <label className="block space-y-2">
                <span className="text-sm font-medium">Default email message</span>
                <textarea
                  className={inputClass}
                  rows={8}
                  value={draft.email_body}
                  maxLength={10000}
                  required
                  onChange={e => changeField('email_body', e.target.value)}
                />
              </label>

              <div className="flex flex-wrap gap-2 text-xs">
                {['{{name}}', '{{event}}', '{{category}}'].map(variable => (
                  <code key={variable}
                    className="rounded-lg bg-indigo-50 px-3 py-2 text-indigo-700">
                    {variable}
                  </code>
                ))}
              </div>

              {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
              {success && <p role="status" className="text-sm text-emerald-600">{success}</p>}

              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-medium text-white disabled:opacity-50"
                >
                  <Save size={16} />
                  {saving ? 'Saving...' : 'Save Settings'}
                </button>

                <button
                  type="button"
                  onClick={reset}
                  className="flex items-center gap-2 rounded-xl border border-slate-200 px-5 py-3 text-sm"
                >
                  <RotateCcw size={16} />
                  Discard unsaved changes
                </button>
              </div>
            </div>
          </section>
        </fieldset>
      </form>

      <section className={cardClass}>
        <h2 className="mb-5 font-semibold">Distribution settings</h2>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <p className="text-sm text-slate-500">Delivery mode</p>
            <p className="mt-2 font-semibold capitalize">
              {config?.mode ?? 'Unavailable'}
            </p>
          </div>
          <div>
            <p className="text-sm text-slate-500">Daily attempt limit</p>
            <p className="mt-2 font-semibold">
              {config ? (config.mode === 'simulation' ? 1000 : 250) : '—'}
            </p>
          </div>
          <div>
            <p className="text-sm text-slate-500">Minute attempt limit</p>
            <p className="mt-2 font-semibold">
              {config ? (config.mode === 'simulation' ? 60 : 20) : '—'}
            </p>
          </div>
        </div>
      </section>

    </div>
  )
}
