import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
  LayoutTemplate, UploadCloud, Search,
  Download, Pencil, Trash2, X,
  LoaderCircle, AlertCircle, CheckCircle2,
  FileText, Image, RefreshCw, Eye, SlidersHorizontal
} from 'lucide-react'
import { saveAs } from 'file-saver'

import TemplatePreview from '../components/certificates/TemplatePreview'
import TemplatePreviewModal from '../components/certificates/TemplatePreviewModal'
import TemplateEditor from '../components/certificates/TemplateEditor'

import {
  getTemplates,
  createTemplate,
  downloadTemplate,
  updateTemplateDetails,
  deleteTemplate,
} from '../services/template.service'

import type {
  CertificateTemplate,
} from '../types/template'

const inputClass =
  'w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:opacity-50'

function formatSize(bytes: number) {
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`
  }

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function formatType(type: string) {
  if (type === 'application/pdf') return 'PDF'
  if (type === 'image/png') return 'PNG'
  return 'JPG'
}

export default function TemplatesPage() {
  const [templates, setTemplates] =
    useState<CertificateTemplate[]>([])

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [formError, setFormError] = useState('')

  const [configuring, setConfiguring] =
    useState<CertificateTemplate | null>(null)

  const [previewing, setPreviewing] =
    useState<CertificateTemplate | null>(null)

  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] =
    useState<CertificateTemplate | null>(null)

  const [deleting, setDeleting] =
    useState<CertificateTemplate | null>(null)

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [file, setFile] = useState<File | null>(null)

  useEffect(() => {
    let cancelled = false

    async function initialize() {
      try {
        const data = await getTemplates()

        if (!cancelled) {
          setTemplates(data)
        }
      } catch {
        if (!cancelled) {
          setError('Unable to load certificate templates.')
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
  }, [])

  async function refreshTemplates() {
    setLoading(true)
    setError('')

    try {
      setTemplates(await getTemplates())
    } catch {
      setError('Unable to refresh templates.')
    } finally {
      setLoading(false)
    }
  }

  function openUpload() {
    setEditing(null)
    setName('')
    setDescription('')
    setFile(null)
    setFormError('')
    setFormOpen(true)
  }

  function openEdit(template: CertificateTemplate) {
    setEditing(template)
    setName(template.name)
    setDescription(template.description)
    setFile(null)
    setFormError('')
    setFormOpen(true)
  }

  function selectFile(selected: File | null) {
    setFile(selected)
    setFormError('')

    if (selected) {
      setName(previous =>
        previous || selected.name.replace(/\.[^/.]+$/, '')
      )
    }
  }

  async function handleSave(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault()

    if (saving) return

    setFormError('')
    setError('')
    setSuccess('')

    if (!editing && !file) {
      setFormError('Please select a certificate file.')
      return
    }

    setSaving(true)

    try {
      if (editing) {
        await updateTemplateDetails(editing.id, {
          name,
          description,
        })

        setSuccess('Template updated successfully.')
      } else if (file) {
        await createTemplate(
          { name, description },
          file
        )

        setSuccess('Certificate template uploaded successfully.')
      }

      setFormOpen(false)
      setEditing(null)
      setFile(null)

      await refreshTemplates()

    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Unable to save template.'
      )
    } finally {
      setSaving(false)
    }
  }

  async function handleDownload(
    template: CertificateTemplate
  ) {
    if (saving) return

    setSaving(true)
    setError('')

    try {
      const blob = await downloadTemplate(template)

      saveAs(blob, template.original_filename)
    } catch {
      setError('Unable to download template.')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!deleting || saving) return

    setSaving(true)
    setError('')
    setSuccess('')

    try {
      await deleteTemplate(deleting.id)

      setDeleting(null)
      setSuccess('Template deleted successfully.')

      await refreshTemplates()
    } catch (err) {
      setDeleting(null)

      const message =
        err instanceof Error
          ? err.message
          : 'Unable to delete template.'

      await refreshTemplates()
      setError(message)
    } finally {
      setSaving(false)
    }
  }

  const visibleTemplates = templates.filter(template => {
    const matchesSearch =
      `${template.name} ${template.description}`
        .toLowerCase()
        .includes(search.trim().toLowerCase())

    const matchesType =
      filter === 'all' ||
      formatType(template.file_type) === filter

    return matchesSearch && matchesType
  })

  return (
    <div className="space-y-8">

      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Certificate Templates
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Manage and reuse your professional certificate designs.
          </p>
        </div>

        <button
          onClick={openUpload}
          disabled={saving || loading}
          className="flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 disabled:opacity-50"
        >
          <UploadCloud size={19} />
          Upload Template
        </button>
      </header>

      {error && (
        <div role="alert" className="flex items-center gap-3 rounded-xl bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle size={20} />
          <span className="flex-1">{error}</span>

          <button
            aria-label="Dismiss error"
            onClick={() => setError('')}
          >
            <X size={18} />
          </button>
        </div>
      )}

      {success && (
        <div role="status" className="flex items-center gap-3 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-700">
          <CheckCircle2 size={20} />
          <span className="flex-1">{success}</span>

          <button
            aria-label="Dismiss notification"
            onClick={() => setSuccess('')}
          >
            <X size={18} />
          </button>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">

        {[
          {
            label: 'Total templates',
            count: templates.length,
            icon: LayoutTemplate,
          },
          {
            label: 'Image templates',
            count: templates.filter(t =>
              t.file_type.startsWith('image/')
            ).length,
            icon: Image,
          },
          {
            label: 'PDF templates',
            count: templates.filter(t =>
              t.file_type === 'application/pdf'
            ).length,
            icon: FileText,
          },
        ].map(({ label, count, icon: Icon }) => (
          <div
            key={label}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm text-slate-500">
                {label}
              </p>

              <Icon
                size={23}
                className="text-indigo-600"
              />
            </div>

            <p className="mt-4 text-3xl font-bold">
              {loading ? '—' : count}
            </p>
          </div>
        ))}

      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row">

        <div className="relative flex-1">
          <Search
            size={18}
            className="absolute left-3 top-3.5 text-slate-400"
          />

          <input
            aria-label="Search templates"
            placeholder="Search certificate templates..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className={`${inputClass} pl-10`}
          />
        </div>

        <select
          aria-label="Filter template format"
          value={filter}
          onChange={e => setFilter(e.target.value)}
          className={`${inputClass} sm:w-40`}
        >
          <option value="all">All formats</option>
          <option value="PDF">PDF</option>
          <option value="PNG">PNG</option>
          <option value="JPG">JPG</option>
        </select>

        <button
          aria-label="Refresh templates"
          onClick={() => void refreshTemplates()}
          disabled={loading || saving}
          className="rounded-xl border border-slate-200 p-3 text-slate-600 hover:bg-slate-50"
        >
          <RefreshCw
            size={20}
            className={loading ? 'animate-spin' : ''}
          />
        </button>

      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-3 py-20 text-slate-500">
          <LoaderCircle className="animate-spin text-indigo-500" />
          Loading templates...
        </div>
      ) : visibleTemplates.length === 0 ? (
        <section className="rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center shadow-sm">

          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl bg-indigo-50">
            <LayoutTemplate
              size={39}
              className="text-indigo-500"
            />
          </div>

          <h2 className="mt-5 text-xl font-semibold">
            {error
              ? 'Unable to display templates'
              : templates.length === 0
                ? 'No certificate templates yet'
                : 'No matching templates'}
          </h2>

          <p className="mt-2 text-sm text-slate-500">
            {error
              ? 'Refresh the template library and try again.'
              : 'Upload a blank certificate or change your filters.'}
          </p>

          {!error && templates.length === 0 && (
            <button
              onClick={openUpload}
              disabled={saving}
              className="mt-6 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white"
            >
              Upload First Template
            </button>
          )}

        </section>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">

          {visibleTemplates.map(template => (
            <article
              key={template.id}
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md"
            >

              <div className="aspect-[7/5] overflow-hidden bg-slate-100 p-3">
                <TemplatePreview
                  key={template.file_path}
                  template={template}
                />
              </div>

              <div className="p-5">

                <div className="flex items-center gap-2">

                  <span className="rounded-md bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-600">
                    {formatType(template.file_type)}
                  </span>

                  <span className="text-xs text-slate-500">
                    {formatSize(template.file_size)}
                  </span>

                </div>

                <h2 className="mt-3 break-words text-lg font-semibold">
                  {template.name}
                </h2>

                <p className="mt-2 min-h-10 break-words text-sm text-slate-500">
                  {template.description || 'No description'}
                </p>

                <p className="mt-3 text-xs text-slate-400">
                  Dimensions: {Math.round(template.width)} × {Math.round(template.height)}
                  {' '}
                  {template.file_type === 'application/pdf' ? 'pt' : 'px'}
                </p>

                <button
                  disabled={saving}
                  onClick={() => setConfiguring(template)}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-50 px-4 py-2.5 text-sm font-semibold text-indigo-700 hover:bg-indigo-100"
                >
                  <SlidersHorizontal size={17} />
                  Configure Certificate
                </button>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">

                  <button
                    disabled={saving}
                    onClick={() => void handleDownload(template)}
                    className="flex items-center gap-2 rounded-lg px-2 py-2 text-xs font-medium text-indigo-600 hover:bg-indigo-50"
                  >
                    <Download size={16} />
                    Download
                  </button>

                  <div className="flex gap-1">

                    <button
                      title="Preview template"
                      aria-label={`Preview ${template.name}`}
                      disabled={saving}
                      onClick={() => setPreviewing(template)}
                      className="flex items-center gap-1 rounded-lg p-2 text-xs font-medium text-indigo-600 hover:bg-indigo-50"
                    >
                      <Eye size={17} />
                      Preview
                    </button>

                    <button
                      title="Edit template"
                      aria-label={`Edit ${template.name}`}
                      disabled={saving}
                      onClick={() => openEdit(template)}
                      className="rounded-lg p-2 text-indigo-600 hover:bg-indigo-50"
                    >
                      <Pencil size={17} />
                    </button>

                    <button
                      title="Delete template"
                      aria-label={`Delete ${template.name}`}
                      disabled={saving}
                      onClick={() => setDeleting(template)}
                      className="rounded-lg p-2 text-red-500 hover:bg-red-50"
                    >
                      <Trash2 size={17} />
                    </button>

                  </div>
                </div>
              </div>
            </article>
          ))}

        </div>
      )}

      {configuring && (
        <TemplateEditor
          key={configuring.id}
          template={configuring}
          onClose={() => setConfiguring(null)}
          onSaved={updated => {
            setTemplates(previous =>
              previous.map(item =>
                item.id === updated.id ? updated : item
              )
            )
          }}
        />
      )}

      {previewing && (
        <TemplatePreviewModal
          key={previewing.id}
          template={previewing}
          onClose={() => setPreviewing(null)}
        />
      )}

      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">

          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="template-form-title"
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl bg-white p-7 shadow-2xl"
          >

            <div className="flex items-center justify-between">

              <h2
                id="template-form-title"
                className="text-xl font-bold"
              >
                {editing ? 'Edit Template' : 'Upload Certificate Template'}
              </h2>

              <button
                aria-label="Close template form"
                disabled={saving}
                onClick={() => setFormOpen(false)}
                className="rounded-lg p-2 hover:bg-slate-100"
              >
                <X size={21} />
              </button>

            </div>

            <form
              onSubmit={handleSave}
              className="mt-6 space-y-5"
            >

              {formError && (
                <div role="alert" className="break-words rounded-xl bg-red-50 p-4 text-sm text-red-700">
                  {formError}
                </div>
              )}

              {!editing && (
                <div>

                  <label
                    htmlFor="template-file"
                    className="mb-2 block text-sm font-medium"
                  >
                    Certificate file *
                  </label>

                  <label
                    onDragOver={e => e.preventDefault()}
                    onDrop={e => {
                      e.preventDefault()

                      if (!saving) {
                        selectFile(
                          e.dataTransfer.files[0] ?? null
                        )
                      }
                    }}
                    className="flex cursor-pointer flex-col items-center rounded-2xl border-2 border-dashed border-indigo-200 bg-indigo-50/50 p-8 text-center hover:border-indigo-500"
                  >
                    <UploadCloud
                      size={35}
                      className="text-indigo-500"
                    />

                    <span className="mt-3 text-sm font-medium text-indigo-700">
                      Click to browse or drag and drop
                    </span>

                    <span className="mt-2 text-xs text-slate-500">
                      PNG, JPG or single-page PDF · Max 10 MiB
                    </span>

                    <input
                      id="template-file"
                      type="file"
                      accept=".png,.jpg,.jpeg,.pdf"
                      disabled={saving}
                      onChange={e =>
                        selectFile(e.target.files?.[0] ?? null)
                      }
                      className="sr-only"
                    />

                  </label>

                  {file && (
                    <div className="mt-3 flex items-center gap-3 rounded-xl border border-slate-200 p-3">

                      <FileText
                        size={21}
                        className="shrink-0 text-indigo-600"
                      />

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">
                          {file.name}
                        </p>

                        <p className="text-xs text-slate-500">
                          {formatSize(file.size)}
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={saving}
                        aria-label="Remove selected file"
                        onClick={() => setFile(null)}
                      >
                        <X size={18} />
                      </button>

                    </div>
                  )}

                </div>
              )}

              <div>

                <label
                  htmlFor="template-name"
                  className="mb-2 block text-sm font-medium"
                >
                  Template name *
                </label>

                <input
                  id="template-name"
                  required
                  maxLength={150}
                  value={name}
                  disabled={saving}
                  onChange={e => setName(e.target.value)}
                  placeholder="e.g. Participant Certificate"
                  className={inputClass}
                />

              </div>

              <div>

                <label
                  htmlFor="template-description"
                  className="mb-2 block text-sm font-medium"
                >
                  Description
                </label>

                <textarea
                  id="template-description"
                  rows={3}
                  maxLength={2000}
                  value={description}
                  disabled={saving}
                  onChange={e => setDescription(e.target.value)}
                  className={inputClass}
                />

              </div>

              <div className="flex justify-end gap-3 border-t border-slate-100 pt-5">

                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setFormOpen(false)}
                  className="rounded-xl border border-slate-200 px-5 py-3 text-sm"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {saving && (
                    <LoaderCircle
                      size={17}
                      className="animate-spin"
                    />
                  )}

                  {saving
                    ? 'Processing...'
                    : editing
                      ? 'Save Changes'
                      : 'Upload Template'}
                </button>

              </div>
            </form>
          </section>
        </div>
      )}

      {deleting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">

          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-template-title"
            className="w-full max-w-md rounded-3xl bg-white p-7 shadow-xl"
          >
            <Trash2
              size={35}
              className="text-red-500"
            />

            <h2
              id="delete-template-title"
              className="mt-4 text-xl font-bold"
            >
              Delete template?
            </h2>

            <p className="mt-3 text-sm text-slate-500">
              Permanently delete <strong>{deleting.name}</strong>?
              Templates assigned to categories cannot be deleted.
            </p>

            <div className="mt-6 flex justify-end gap-3">

              <button
                disabled={saving}
                onClick={() => setDeleting(null)}
                className="rounded-xl border border-slate-200 px-5 py-3 text-sm"
              >
                Cancel
              </button>

              <button
                disabled={saving}
                onClick={() => void handleDelete()}
                className="rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold text-white disabled:opacity-50"
              >
                {saving ? 'Deleting...' : 'Delete Template'}
              </button>

            </div>
          </section>
        </div>
      )}

    </div>
  )
}
