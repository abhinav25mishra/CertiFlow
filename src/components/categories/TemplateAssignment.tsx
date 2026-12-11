import { useEffect, useState } from 'react'

import {
  Award,
  Link2,
  Unlink,
  LoaderCircle,
  CheckCircle2,
  AlertCircle,
  ChevronDown,
} from 'lucide-react'

import {
  getTemplates,
  getTemplate,
  getTemplateAssignments,
  assignTemplate,
  unassignTemplate,
} from '../../services/template.service'

import type {
  CertificateTemplate,
} from '../../types/template'

interface Props {
  categoryId: string
}

export default function TemplateAssignment({
  categoryId,
}: Props) {
  const [assigned, setAssigned] =
    useState<CertificateTemplate | null>(null)

  const [templates, setTemplates] =
    useState<CertificateTemplate[]>([])

  const [selectedId, setSelectedId] =
    useState('')

  const [loading, setLoading] =
    useState(true)

  const [optionsLoading, setOptionsLoading] =
    useState(false)

  const [saving, setSaving] =
    useState(false)

  const [editing, setEditing] =
    useState(false)

  const [error, setError] =
    useState('')

  const [success, setSuccess] =
    useState('')

  useEffect(() => {
    let cancelled = false

    async function initialize() {
      try {
        const assignments =
          await getTemplateAssignments([categoryId])

        const assignment = assignments.find(
          item => item.category_id === categoryId
        )

        const template = assignment
          ? await getTemplate(assignment.template_id)
          : null

        if (!cancelled) {
          setAssigned(template)
          setSelectedId(template?.id ?? '')
        }
      } catch {
        if (!cancelled) {
          setError(
            'Unable to retrieve template assignment.'
          )
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    void initialize()

    return () => {
      cancelled = true
    }
  }, [categoryId])

  async function openAssignment() {
    setEditing(true)
    setOptionsLoading(true)
    setError('')
    setSuccess('')

    try {
      const data = await getTemplates()

      setTemplates(data)
      setSelectedId(assigned?.id ?? '')
    } catch {
      setError(
        'Unable to retrieve available templates.'
      )
    } finally {
      setOptionsLoading(false)
    }
  }

  async function handleAssign() {
    if (!selectedId || saving) return

    const selected = templates.find(
      item => item.id === selectedId
    )

    if (!selected) {
      setError(
        'Please select an available template.'
      )
      return
    }

    setSaving(true)
    setError('')
    setSuccess('')

    try {
      await assignTemplate(
        categoryId,
        selectedId
      )

      setAssigned(selected)
      setEditing(false)

      setSuccess(
        'Template assigned successfully.'
      )
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to assign template.'
      )
    } finally {
      setSaving(false)
    }
  }

  async function handleRemove() {
    if (!assigned || saving) return

    const confirmed = window.confirm(
      'Remove this template assignment? ' +
      'The original certificate template will not be deleted.'
    )

    if (!confirmed) return

    setSaving(true)
    setError('')
    setSuccess('')

    try {
      await unassignTemplate(categoryId)

      setAssigned(null)
      setSelectedId('')
      setEditing(false)

      setSuccess(
        'Template assignment removed.'
      )
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to remove assignment.'
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="mt-5 border-t border-slate-100 pt-4">

      <div className="mb-3 flex items-center justify-between gap-2">

        <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
          <Award size={17} className="text-indigo-600" />
          Certificate template
        </div>

        {!loading && (
          <span
            className={`rounded-full px-2.5 py-1 text-xs font-medium ${
              assigned
                ? 'bg-emerald-50 text-emerald-700'
                : 'bg-amber-50 text-amber-700'
            }`}
          >
            {assigned ? 'Assigned' : 'Unassigned'}
          </span>
        )}

      </div>

      {loading ? (
        <div className="flex items-center gap-2 py-3 text-sm text-slate-500">
          <LoaderCircle size={16} className="animate-spin" />
          Loading assignment...
        </div>
      ) : (
        <>
          {assigned ? (
            <div className="flex items-center gap-3 rounded-xl border border-indigo-100 bg-indigo-50/60 p-3">

              <div className="rounded-lg bg-white p-2.5 text-indigo-600">
                <Award size={22} />
              </div>

              <div className="min-w-0 flex-1">

                <p className="truncate text-sm font-semibold text-slate-800">
                  {assigned.name}
                </p>

                <p className="mt-1 truncate text-xs text-slate-500">
                  {assigned.original_filename}
                </p>

              </div>

              <CheckCircle2
                size={18}
                className="shrink-0 text-emerald-600"
              />

            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-center">

              <Award
                size={26}
                className="mx-auto mb-2 text-slate-400"
              />

              <p className="text-sm font-medium text-slate-600">
                No template assigned
              </p>

              <p className="mt-1 text-xs text-slate-400">
                Assign a design to generate certificates for this category.
              </p>

            </div>
          )}

          {!editing && (
            <div className="mt-3 flex flex-wrap gap-2">

              <button
                type="button"
                disabled={saving}
                onClick={() => void openAssignment()}
                className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-indigo-200 px-3 py-2.5 text-xs font-semibold text-indigo-600 transition hover:bg-indigo-50 disabled:opacity-50"
              >
                <Link2 size={15} />

                {assigned
                  ? 'Change Template'
                  : 'Assign Template'}
              </button>

              {assigned && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleRemove()}
                  className="flex items-center justify-center gap-2 rounded-lg border border-red-100 px-3 py-2.5 text-xs font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                >
                  {saving
                    ? <LoaderCircle size={15} className="animate-spin" />
                    : <Unlink size={15} />}

                  Remove
                </button>
              )}

            </div>
          )}

          {editing && (
            <div className="mt-3 space-y-3 rounded-xl border border-slate-200 bg-white p-3">

              <label
                htmlFor={`template-${categoryId}`}
                className="block text-xs font-semibold text-slate-700"
              >
                Select certificate template
              </label>

              {optionsLoading ? (
                <div className="flex items-center gap-2 py-2 text-xs text-slate-500">
                  <LoaderCircle size={15} className="animate-spin" />
                  Loading templates...
                </div>
              ) : (
                <>
                  <div className="relative">

                    <select
                      id={`template-${categoryId}`}
                      value={selectedId}
                      disabled={saving}
                      onChange={event => {
                        setSelectedId(event.target.value)
                        setError('')
                      }}
                      className="w-full appearance-none rounded-lg border border-slate-200 bg-white px-3 py-2.5 pr-8 text-sm outline-none focus:border-indigo-500"
                    >
                      <option value="">
                        Choose a template
                      </option>

                      {templates.map(template => (
                        <option
                          key={template.id}
                          value={template.id}
                        >
                          {template.name}
                        </option>
                      ))}
                    </select>

                    <ChevronDown
                      size={15}
                      className="pointer-events-none absolute right-3 top-3 text-slate-400"
                    />

                  </div>

                  {templates.length === 0 && (
                    <p className="rounded-lg bg-amber-50 p-2 text-xs text-amber-700">
                      No available templates.
                      Upload a certificate design from the Templates page.
                    </p>
                  )}
                </>
              )}

              <div className="flex gap-2">

                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    setEditing(false)
                    setSelectedId(assigned?.id ?? '')
                    setError('')
                  }}
                  className="flex-1 rounded-lg border border-slate-200 px-3 py-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  disabled={
                    saving ||
                    optionsLoading ||
                    !selectedId ||
                    selectedId === assigned?.id
                  }
                  onClick={() => void handleAssign()}
                  className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-3 py-2.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
                >
                  {saving
                    ? <LoaderCircle size={14} className="animate-spin" />
                    : <Link2 size={14} />}

                  {saving ? 'Saving...' : 'Confirm'}
                </button>

              </div>

            </div>
          )}
        </>
      )}

      {error && (
        <div
          role="alert"
          className="mt-3 flex items-start gap-2 rounded-lg bg-red-50 p-3 text-xs text-red-700"
        >
          <AlertCircle size={15} className="shrink-0" />
          {error}
        </div>
      )}

      {success && (
        <div
          role="status"
          className="mt-3 flex items-center gap-2 rounded-lg bg-emerald-50 p-3 text-xs text-emerald-700"
        >
          <CheckCircle2 size={15} className="shrink-0" />
          {success}
        </div>
      )}

    </section>
  )
}
