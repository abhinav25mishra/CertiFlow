import TemplateAssignment from '../components/categories/TemplateAssignment'

import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
  Tags, Plus, Search, Pencil, Trash2,
  CalendarDays, LoaderCircle, X,
  CheckCircle2, AlertCircle, Sparkles, Users
} from 'lucide-react'

import { getEvents } from '../services/event.service'
import {
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  addDefaultCategories,
} from '../services/category.service'

import type { CertificateEvent } from '../types/event'
import type { CertificateCategory } from '../types/category'
import { categorySchema } from '../features/categories/category.schema'

const colors = [
  '#2563eb', '#059669', '#9333ea',
  '#d97706', '#0891b2', '#dc2626',
  '#6366f1', '#64748b',
]

const inputClass =
  'w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:opacity-50'

export default function CategoriesPage() {
  const [events, setEvents] = useState<CertificateEvent[]>([])
  const [eventId, setEventId] = useState('')
  const [categories, setCategories] =
    useState<CertificateCategory[]>([])

  const [eventsLoading, setEventsLoading] = useState(true)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [formError, setFormError] = useState('')
  const [search, setSearch] = useState('')

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] =
    useState<CertificateCategory | null>(null)
  const [deleting, setDeleting] =
    useState<CertificateCategory | null>(null)

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [color, setColor] = useState('#6366f1')

  useEffect(() => {
    let cancelled = false

    async function initialize() {
      try {
        const data = await getEvents()

        if (!cancelled) {
          setEvents(data)
          setEventId(data[0]?.id ?? '')
        }
      } catch {
        if (!cancelled) {
          setError('Unable to load events.')
        }
      } finally {
        if (!cancelled) {
          setEventsLoading(false)
        }
      }
    }

    void initialize()

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!eventId) return

    let cancelled = false

    async function initializeCategories() {
      try {
        const data = await getCategories(eventId)

        if (!cancelled) {
          setCategories(data)
        }
      } catch {
        if (!cancelled) {
          setError('Unable to load categories.')
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    void initializeCategories()

    return () => {
      cancelled = true
    }
  }, [eventId])

  async function reloadCategories() {
    try {
      setCategories(await getCategories(eventId))
    } catch {
      setError('Unable to refresh categories.')
    }
  }

  function openCreate() {
    setEditing(null)
    setName('')
    setDescription('')
    setColor('#6366f1')
    setFormError('')
    setFormOpen(true)
  }

  function openEdit(category: CertificateCategory) {
    setEditing(category)
    setName(category.name)
    setDescription(category.description)
    setColor(category.color)
    setFormError('')
    setFormOpen(true)
  }

  async function handleSave(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()

    if (saving || !eventId) return

    setFormError('')
    setError('')
    setSuccess('')

    const result = categorySchema.safeParse({
      event_id: eventId,
      name,
      description,
      color,
    })

    if (!result.success) {
      setFormError(
        result.error.issues[0]?.message ??
        'Please check category details.'
      )
      return
    }

    setSaving(true)

    try {
      if (editing) {
        await updateCategory(editing.id, result.data)
        setSuccess('Category updated successfully.')
      } else {
        await createCategory(result.data)
        setSuccess('Category created successfully.')
      }

      setFormOpen(false)
      setEditing(null)
      await reloadCategories()
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Unable to save category.'
      )
    } finally {
      setSaving(false)
    }
  }

  async function handleDefaults() {
    if (!eventId || saving) return

    setSaving(true)
    setError('')
    setSuccess('')

    try {
      const count = await addDefaultCategories(eventId)

      setSuccess(
        count === 0
          ? 'All default categories already exist.'
          : `${count} default categories added.`
      )

      await reloadCategories()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to add default categories.'
      )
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
      await deleteCategory(deleting.id, deleting.event_id)
      setDeleting(null)
      setSuccess('Category deleted successfully.')
      await reloadCategories()
    } catch (err) {
      setDeleting(null)
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to delete category.'
      )
    } finally {
      setSaving(false)
    }
  }

  const visibleCategories = categories.filter(category =>
    `${category.name} ${category.description}`
      .toLowerCase()
      .includes(search.trim().toLowerCase())
  )

  return (
    <div className="space-y-8">

      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Categories
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Organize recipients by their event roles.
          </p>
        </div>

        <button
          onClick={openCreate}
          disabled={!eventId || saving || loading}
          className="flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
        >
          <Plus size={19} />
          New Category
        </button>
      </header>

      {error && (
        <div role="alert" className="flex items-center gap-3 rounded-xl bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle size={19} />
          <span className="flex-1">{error}</span>
          <button aria-label="Dismiss error" onClick={() => setError('')}>
            <X size={18} />
          </button>
        </div>
      )}

      {success && (
        <div role="status" className="flex items-center gap-3 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-700">
          <CheckCircle2 size={19} />
          <span className="flex-1">{success}</span>
          <button aria-label="Dismiss notification" onClick={() => setSuccess('')}>
            <X size={18} />
          </button>
        </div>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">

        <label htmlFor="category-event" className="mb-3 flex items-center gap-2 text-sm font-semibold">
          <CalendarDays size={18} className="text-indigo-600" />
          Select Event
        </label>

        <select
          id="category-event"
          disabled={eventsLoading || saving || formOpen || !!deleting}
          value={eventId}
          onChange={e => {
            setLoading(true)
            setCategories([])
            setError('')
            setSuccess('')
            setSearch('')
            setEventId(e.target.value)
          }}
          className={inputClass}
        >
          {events.length === 0 && (
            <option value="">
              {eventsLoading ? 'Loading events...' : 'No events available'}
            </option>
          )}

          {events.map(event => (
            <option key={event.id} value={event.id}>
              {event.name}
            </option>
          ))}
        </select>

        <p className="mt-3 text-xs text-slate-500">
          Categories belong to the selected event.
        </p>
      </section>

      {eventsLoading ? (
        <div className="flex justify-center gap-3 py-16 text-slate-500">
          <LoaderCircle className="animate-spin text-indigo-600" />
          Loading events...
        </div>
      ) : !eventId ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
          <CalendarDays size={40} className="mx-auto text-indigo-400" />
          <h2 className="mt-4 font-semibold">
            {error ? 'Unable to load events' : 'Create an event first'}
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            {error
              ? 'Refresh the page and try again.'
              : 'Visit the Events page to create your first event.'}
          </p>
        </section>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2">

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-sm text-slate-500">Total categories</p>
                <Tags size={22} className="text-indigo-600" />
              </div>
              <p className="mt-4 text-3xl font-bold">
                {loading ? '—' : categories.length}
              </p>
            </div>

            <div className="rounded-2xl border border-indigo-100 bg-indigo-50 p-6">

              <h2 className="font-semibold text-indigo-900">
                Quick setup
              </h2>

              <p className="mt-2 text-xs text-indigo-700">
                Add Participant, Organizer, Guest,
                Volunteer, Speaker and Winner categories.
              </p>

              <button
                onClick={() => void handleDefaults()}
                disabled={saving || loading}
                className="mt-4 flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"
              >
                <Sparkles size={16} />
                Add Default Categories
              </button>

            </div>
          </div>

          <div className="relative">
            <Search size={18} className="absolute left-3 top-3.5 text-slate-400" />
            <input
              aria-label="Search categories"
              placeholder="Search categories..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className={`${inputClass} pl-10`}
            />
          </div>

          {loading ? (
            <div className="flex justify-center gap-3 py-16 text-slate-500">
              <LoaderCircle className="animate-spin text-indigo-600" />
              Loading categories...
            </div>
          ) : visibleCategories.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
              <Tags size={42} className="mx-auto text-indigo-400" />
              <h2 className="mt-4 font-semibold">
                {categories.length === 0
                  ? 'No categories available'
                  : 'No matching categories'}
              </h2>
              <p className="mt-2 text-sm text-slate-500">
                Create a custom category or add the default categories.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">

              {visibleCategories.map(category => (
                <article
                  key={category.id}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:shadow-md"
                >

                  <div className="flex items-center justify-between">

                    <div
                      className="rounded-xl p-3"
                      style={{
                        color: category.color,
                        backgroundColor: `${category.color}18`,
                      }}
                    >
                      <Users size={24} />
                    </div>

                    <div className="flex gap-1">
                      <button
                        title="Edit category"
                        aria-label={`Edit ${category.name}`}
                        disabled={saving}
                        onClick={() => openEdit(category)}
                        className="rounded-lg p-2 text-indigo-600 hover:bg-indigo-50"
                      >
                        <Pencil size={17} />
                      </button>

                      <button
                        title="Delete category"
                        aria-label={`Delete ${category.name}`}
                        disabled={saving}
                        onClick={() => setDeleting(category)}
                        className="rounded-lg p-2 text-red-500 hover:bg-red-50"
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>

                  </div>

                  <h2 className="mt-5 break-words text-lg font-semibold">
                    {category.name}
                  </h2>

                  <p className="mt-2 min-h-10 break-words text-sm text-slate-500">
                    {category.description || 'No description'}
                  </p>

                  <TemplateAssignment
                    key={category.id}
                    categoryId={category.id}
                  />

                </article>
              ))}

            </div>
          )}
        </>
      )}

      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="category-form-title"
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl"
          >

            <div className="flex items-center justify-between">
              <h2 id="category-form-title" className="text-xl font-bold">
                {editing ? 'Edit Category' : 'New Category'}
              </h2>

              <button
                aria-label="Close category form"
                disabled={saving}
                onClick={() => setFormOpen(false)}
                className="rounded-lg p-2 hover:bg-slate-100"
              >
                <X size={21} />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-6 space-y-5">

              {formError && (
                <div role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
                  {formError}
                </div>
              )}

              <div>
                <label htmlFor="category-name" className="mb-2 block text-sm font-medium">
                  Category name *
                </label>
                <input
                  id="category-name"
                  required
                  autoFocus
                  maxLength={100}
                  value={name}
                  disabled={saving}
                  onChange={e => setName(e.target.value)}
                  placeholder="e.g. Guest of Honour"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="category-description" className="mb-2 block text-sm font-medium">
                  Description
                </label>
                <textarea
                  id="category-description"
                  rows={3}
                  maxLength={1000}
                  value={description}
                  disabled={saving}
                  onChange={e => setDescription(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <p className="mb-3 text-sm font-medium">Category colour</p>

                <div className="flex flex-wrap items-center gap-3">
                  {colors.map(value => (
                    <button
                      key={value}
                      type="button"
                      aria-label={`Select colour ${value}`}
                      aria-pressed={color === value}
                      disabled={saving}
                      onClick={() => setColor(value)}
                      style={{ backgroundColor: value }}
                      className={`flex h-9 w-9 items-center justify-center rounded-full text-white ${
                        color === value
                          ? 'ring-2 ring-indigo-500 ring-offset-2'
                          : ''
                      }`}
                    >
                      {color === value && <CheckCircle2 size={18} />}
                    </button>
                  ))}

                  <input
                    type="color"
                    aria-label="Custom category colour"
                    value={color}
                    disabled={saving}
                    onChange={e => setColor(e.target.value)}
                    className="h-9 w-10 cursor-pointer rounded"
                  />
                </div>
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
                  {saving && <LoaderCircle size={17} className="animate-spin" />}
                  {saving ? 'Saving...' : 'Save Category'}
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
            aria-labelledby="delete-category-title"
            className="w-full max-w-md rounded-3xl bg-white p-7 shadow-xl"
          >
            <Trash2 size={32} className="text-red-500" />

            <h2 id="delete-category-title" className="mt-4 text-xl font-bold">
              Delete category?
            </h2>

            <p className="mt-3 text-sm text-slate-500">
              Delete <strong>{deleting.name}</strong>?
              This action cannot be undone.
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
                {saving ? 'Deleting...' : 'Delete Category'}
              </button>
            </div>
          </section>
        </div>
      )}

    </div>
  )
}
