import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
  CalendarDays, Plus, Search, Pencil, Trash2,
  MapPin, Users, X, LoaderCircle, AlertCircle,
  CheckCircle2, Clock, Archive, RefreshCw
} from 'lucide-react'
import {
  getEvents, createEvent, updateEvent, deleteEvent
} from '../services/event.service'
import {
  EVENT_STATUSES
} from '../types/event'
import type {
  CertificateEvent, EventInput
} from '../types/event'
import { eventSchema } from '../features/events/event.schema'

const emptyForm: EventInput = {
  name: '',
  description: '',
  event_date: '',
  venue: '',
  organizer: '',
  status: 'draft',
}

const statusStyles = {
  draft: 'bg-slate-100 text-slate-600',
  active: 'bg-emerald-100 text-emerald-700',
  completed: 'bg-indigo-100 text-indigo-700',
  archived: 'bg-amber-100 text-amber-700',
}

const inputClass =
  'w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:opacity-50'

function formatDate(date: string) {
  return new Date(`${date}T00:00:00`).toLocaleDateString(
    'en-IN',
    {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }
  )
}

export default function EventsPage() {
  const [events, setEvents] = useState<CertificateEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [formError, setFormError] = useState('')
  const [success, setSuccess] = useState('')

  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [sort, setSort] = useState('newest')

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] =
    useState<CertificateEvent | null>(null)

  const [deleting, setDeleting] =
    useState<CertificateEvent | null>(null)

  const [form, setForm] = useState<EventInput>({
    ...emptyForm,
  })

  const loadEvents = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      setEvents(await getEvents())
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load events.'
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    async function initializeEvents() {
      try {
        const data = await getEvents()

        if (!cancelled) {
          setEvents(data)
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to load events.'
          )
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    void initializeEvents()

    return () => {
      cancelled = true
    }
  }, [])

  function openCreate() {
    setEditing(null)
    setForm({ ...emptyForm })
    setFormError('')
    setSuccess('')
    setFormOpen(true)
  }

  function openEdit(event: CertificateEvent) {
    setEditing(event)

    setForm({
      name: event.name,
      description: event.description,
      event_date: event.event_date,
      venue: event.venue,
      organizer: event.organizer,
      status: event.status,
    })

    setFormError('')
    setSuccess('')
    setFormOpen(true)
  }

  function closeForm() {
    if (saving) return
    setFormOpen(false)
    setFormError('')
    setEditing(null)
  }

  function updateField<K extends keyof EventInput>(
    key: K,
    value: EventInput[K]
  ) {
    setForm(previous => ({
      ...previous,
      [key]: value,
    }))
  }

  async function handleSave(
    e: FormEvent<HTMLFormElement>
  ) {
    e.preventDefault()
    if (saving) return

    setFormError('')
    setSuccess('')

    const validation = eventSchema.safeParse(form)

    if (!validation.success) {
      setFormError(
        validation.error.issues[0]?.message ||
          'Please check the event details.'
      )
      return
    }

    setSaving(true)

    try {
      if (editing) {
        await updateEvent(editing.id, validation.data)
        setSuccess('Event updated successfully.')
      } else {
        await createEvent(validation.data)
        setSuccess('Event created successfully.')
      }

      setFormOpen(false)
      setEditing(null)
      await loadEvents()
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Unable to save event.'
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
      await deleteEvent(deleting.id)
      setDeleting(null)
      setSuccess('Event deleted successfully.')
      await loadEvents()
    } catch (err) {
      setDeleting(null)
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to delete event.'
      )
    } finally {
      setSaving(false)
    }
  }

  const visibleEvents = events
    .filter(event => {
      const query = search.trim().toLowerCase()

      const matchesSearch = [
        event.name,
        event.venue,
        event.organizer,
        event.description,
      ].some(value =>
        value.toLowerCase().includes(query)
      )

      const matchesStatus =
        filter === 'all' || event.status === filter

      return matchesSearch && matchesStatus
    })
    .sort((a, b) => {
      if (sort === 'oldest') {
        return a.event_date.localeCompare(b.event_date)
      }

      if (sort === 'name') {
        return a.name.localeCompare(b.name)
      }

      return b.event_date.localeCompare(a.event_date)
    })

  const stats = [
    {
      label: 'Total events',
      value: events.length,
      icon: CalendarDays,
      style: 'bg-indigo-50 text-indigo-600',
    },
    {
      label: 'Active',
      value: events.filter(e => e.status === 'active').length,
      icon: Clock,
      style: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'Completed',
      value: events.filter(e => e.status === 'completed').length,
      icon: CheckCircle2,
      style: 'bg-blue-50 text-blue-600',
    },
    {
      label: 'Draft',
      value: events.filter(e => e.status === 'draft').length,
      icon: Pencil,
      style: 'bg-amber-50 text-amber-600',
    },
  ]

  return (
    <div className="space-y-8">

      {/* Page header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Events
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Create and manage your certificate events.
          </p>
        </div>

        <button
          onClick={openCreate}
          disabled={saving}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500 disabled:opacity-50"
        >
          <Plus size={19} />
          New Event
        </button>
      </div>

      {/* Notifications */}
      {error && (
        <div role="alert" className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle size={20} className="shrink-0" />
          <span className="flex-1">{error}</span>
          <button aria-label="Dismiss error" onClick={() => setError('')}>
            <X size={18} />
          </button>
        </div>
      )}

      {success && (
        <div role="status" className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
          <CheckCircle2 size={20} className="shrink-0" />
          <span className="flex-1">{success}</span>
          <button aria-label="Dismiss message" onClick={() => setSuccess('')}>
            <X size={18} />
          </button>
        </div>
      )}

      {/* Live event statistics */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(({ label, value, icon: Icon, style }) => (
          <div key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm text-slate-500">{label}</p>
              <div className={`rounded-xl p-3 ${style}`}>
                <Icon size={21} />
              </div>
            </div>
            <p className="mt-4 text-3xl font-bold">
              {loading || error ? '—' : value}
            </p>
          </div>
        ))}
      </div>

      {/* Events list */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">

        <div className="flex flex-col gap-3 border-b border-slate-200 p-5 xl:flex-row">

          <div className="relative flex-1">
            <Search size={18} className="absolute left-3 top-3.5 text-slate-400" />
            <input
              aria-label="Search events"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search events..."
              className={`${inputClass} pl-10`}
            />
          </div>

          <select
            aria-label="Filter event status"
            value={filter}
            onChange={e => setFilter(e.target.value)}
            className={`${inputClass} xl:w-44`}
          >
            <option value="all">All statuses</option>
            {EVENT_STATUSES.map(status => (
              <option key={status} value={status}>
                {status.charAt(0).toUpperCase() + status.slice(1)}
              </option>
            ))}
          </select>

          <select
            aria-label="Sort events"
            value={sort}
            onChange={e => setSort(e.target.value)}
            className={`${inputClass} xl:w-44`}
          >
            <option value="newest">Latest event date</option>
            <option value="oldest">Earliest event date</option>
            <option value="name">Name A–Z</option>
          </select>

          <button
            onClick={() => void loadEvents()}
            disabled={loading || saving}
            aria-label="Refresh events"
            title="Refresh events"
            className="rounded-xl border border-slate-200 px-4 py-3 text-slate-600 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-3 py-20 text-sm text-slate-500">
            <LoaderCircle size={24} className="animate-spin text-indigo-600" />
            Loading events...
          </div>
        ) : visibleEvents.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-16 text-center">
            <div className="rounded-2xl bg-indigo-50 p-5 text-indigo-500">
              <CalendarDays size={38} />
            </div>
            <h2 className="mt-5 text-lg font-semibold">
              {error ? 'Unable to load events' : events.length === 0 ? 'No events yet' : 'No matching events'}
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              {error
                ? 'Please refresh and try again.'
                : events.length === 0
                  ? 'Create your first event to get started.'
                  : 'Try changing your search or filters.'}
            </p>

            {!error && events.length === 0 && (
              <button
                onClick={openCreate}
                className="mt-6 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-500"
              >
                Create First Event
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-6 py-4">Event</th>
                  <th className="px-6 py-4">Date</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {visibleEvents.map(event => (
                  <tr key={event.id} className="transition hover:bg-slate-50">
                    <td className="px-6 py-5">
                      <p className="font-semibold text-slate-900">
                        {event.name}
                      </p>

                      {event.venue && (
                        <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                          <MapPin size={13} />
                          {event.venue}
                        </p>
                      )}

                      {event.organizer && (
                        <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                          <Users size={13} />
                          {event.organizer}
                        </p>
                      )}
                    </td>

                    <td className="whitespace-nowrap px-6 py-5 text-slate-600">
                      {formatDate(event.event_date)}
                    </td>

                    <td className="px-6 py-5">
                      <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium capitalize ${statusStyles[event.status]}`}>
                        {event.status === 'archived' && <Archive size={12} />}
                        {event.status}
                      </span>
                    </td>

                    <td className="px-6 py-5">
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => openEdit(event)}
                          aria-label={`Edit ${event.name}`}
                          title="Edit event"
                          disabled={saving}
                          className="rounded-lg p-2 text-indigo-600 hover:bg-indigo-50 disabled:opacity-50"
                        >
                          <Pencil size={17} />
                        </button>

                        <button
                          onClick={() => setDeleting(event)}
                          aria-label={`Delete ${event.name}`}
                          title="Delete event"
                          disabled={saving}
                          className="rounded-lg p-2 text-red-500 hover:bg-red-50 disabled:opacity-50"
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>
                    </td>

                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="border-t border-slate-100 px-6 py-4 text-xs text-slate-500">
          Showing {visibleEvents.length} of {events.length} events
        </div>
      </section>

      {/* Create and edit form */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="event-form-title"
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 p-6">
              <div>
                <h2 id="event-form-title" className="text-xl font-bold">
                  {editing ? 'Edit Event' : 'Create New Event'}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Enter your event details below.
                </p>
              </div>

              <button
                onClick={closeForm}
                disabled={saving}
                aria-label="Close event form"
                className="rounded-lg p-2 hover:bg-slate-100"
              >
                <X size={22} />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-5 p-6">

              {formError && (
                <div role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">
                  {formError}
                </div>
              )}

              <div>
                <label htmlFor="event-name" className="mb-2 block text-sm font-medium">
                  Event name *
                </label>
                <input
                  id="event-name"
                  autoFocus
                  required
                  maxLength={200}
                  value={form.name}
                  onChange={e => updateField('name', e.target.value)}
                  placeholder="Annual Tech Fest 2027"
                  className={inputClass}
                  disabled={saving}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="event-date" className="mb-2 block text-sm font-medium">
                    Event date *
                  </label>
                  <input
                    id="event-date"
                    required
                    type="date"
                    value={form.event_date}
                    onChange={e => updateField('event_date', e.target.value)}
                    className={inputClass}
                    disabled={saving}
                  />
                </div>

                <div>
                  <label htmlFor="event-status" className="mb-2 block text-sm font-medium">
                    Status
                  </label>
                  <select
                    id="event-status"
                    value={form.status}
                    onChange={e => updateField('status', e.target.value as EventInput['status'])}
                    className={inputClass}
                    disabled={saving}
                  >
                    {EVENT_STATUSES.map(status => (
                      <option key={status} value={status}>
                        {status.charAt(0).toUpperCase() + status.slice(1)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="event-venue" className="mb-2 block text-sm font-medium">
                    Venue
                  </label>
                  <input
                    id="event-venue"
                    maxLength={300}
                    value={form.venue}
                    onChange={e => updateField('venue', e.target.value)}
                    placeholder="College Auditorium"
                    className={inputClass}
                    disabled={saving}
                  />
                </div>

                <div>
                  <label htmlFor="event-organizer" className="mb-2 block text-sm font-medium">
                    Organizer
                  </label>
                  <input
                    id="event-organizer"
                    maxLength={200}
                    value={form.organizer}
                    onChange={e => updateField('organizer', e.target.value)}
                    placeholder="Department of CSE"
                    className={inputClass}
                    disabled={saving}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="event-description" className="mb-2 block text-sm font-medium">
                  Description
                </label>
                <textarea
                  id="event-description"
                  maxLength={2000}
                  rows={4}
                  value={form.description}
                  onChange={e => updateField('description', e.target.value)}
                  placeholder="Describe your event..."
                  className={`${inputClass} resize-y`}
                  disabled={saving}
                />
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-100 pt-5">
                <button
                  type="button"
                  onClick={closeForm}
                  disabled={saving}
                  className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-medium hover:bg-slate-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
                >
                  {saving && <LoaderCircle size={17} className="animate-spin" />}
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Event'}
                </button>
              </div>

            </form>
          </section>
        </div>
      )}

      {/* Delete confirmation */}
      {deleting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-title"
            className="w-full max-w-md rounded-3xl bg-white p-7 shadow-2xl"
          >
            <div className="mb-5 inline-flex rounded-2xl bg-red-50 p-4 text-red-600">
              <Trash2 size={28} />
            </div>

            <h2 id="delete-title" className="text-xl font-bold">
              Delete event?
            </h2>

            <p className="mt-3 text-sm leading-relaxed text-slate-500">
              Are you sure you want to delete{' '}
              <strong className="text-slate-900">{deleting.name}</strong>?
              This action cannot be undone.
            </p>

            <p className="mt-3 text-xs text-slate-500">
              Events with dependent records must be archived or have their dependencies removed first.
            </p>

            <div className="mt-7 flex justify-end gap-3">
              <button
                onClick={() => setDeleting(null)}
                disabled={saving}
                className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-medium hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                onClick={() => void handleDelete()}
                disabled={saving}
                className="flex items-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-50"
              >
                {saving && <LoaderCircle size={16} className="animate-spin" />}
                {saving ? 'Deleting...' : 'Delete Event'}
              </button>
            </div>
          </section>
        </div>
      )}

    </div>
  )
}
