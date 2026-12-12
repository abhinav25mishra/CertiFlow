import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import type { FormEvent } from 'react'

import {
  Users,
  UserPlus,
  Search,
  Pencil,
  Trash2,
  RefreshCw,
  Mail,
  MailWarning,
  LoaderCircle,
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  X,
  Filter,
} from 'lucide-react'

import { getEvents } from '../services/event.service'
import { getCategories } from '../services/category.service'

import {
  getRecipients,
  createRecipient,
  updateRecipient,
  deleteRecipient,
  deleteSelectedRecipients,
} from '../services/recipient.service'

import {
  recipientInputSchema,
} from '../features/recipients/recipient.schema'

import {
  readSession,
  writeSession,
} from '../utils/session-storage'

import type { Recipient } from '../types/recipient'
import type { CertificateEvent } from '../types/event'
import type { CertificateCategory } from '../types/category'

const PAGE_SIZE = 25

const inputClass =
  'w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:opacity-50'

const primaryClass =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50'

const secondaryClass =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50'

interface RecipientForm {
  fullName: string
  email: string
  categoryId: string
}

const emptyForm: RecipientForm = {
  fullName: '',
  email: '',
  categoryId: '',
}

export default function RecipientsPage(
  { userId }: { userId: string }
) {
  const eventStorageKey = `recipients-event:${userId}`

  const busyRef = useRef(false)

  const [events, setEvents] =
    useState<CertificateEvent[]>([])

  const [eventId, setEventId] = useState('')

  const [categories, setCategories] =
    useState<CertificateCategory[]>([])

  const [recipients, setRecipients] =
    useState<Recipient[]>([])

  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [emailFilter, setEmailFilter] = useState('all')
  const [page, setPage] = useState(0)

  const [selectedIds, setSelectedIds] =
    useState<string[]>([])

  const [formOpen, setFormOpen] = useState(false)

  const [editingRecipient, setEditingRecipient] =
    useState<Recipient | null>(null)

  const [form, setForm] =
    useState<RecipientForm>(emptyForm)

  const [formError, setFormError] = useState('')

  useEffect(() => {
    let active = true

    async function initialize() {
      try {
        const eventData = await getEvents()

        if (!active) return

        setEvents(eventData)

        const savedEvent =
          readSession<string>(eventStorageKey)

        const availableEvent = eventData.find(
          (event) => event.id === savedEvent
        )

        if (availableEvent) {
          const [categoryData, recipientData] =
            await Promise.all([
              getCategories(availableEvent.id),
              getRecipients(availableEvent.id),
            ])

          if (!active) return

          setEventId(availableEvent.id)
          setCategories(categoryData)
          setRecipients(recipientData)
        }
      } catch {
        if (active) {
          setError('Unable to load recipient workspace.')
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    void initialize()

    return () => {
      active = false
    }
  }, [eventStorageKey])

  const categoryNames = useMemo(
    () => new Map(
      categories.map((category) => [
        category.id,
        category.name,
      ])
    ),
    [categories]
  )

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()

    return recipients
      .filter((recipient) => {
        const categoryName =
          categoryNames.get(recipient.category_id) || ''

        const matchesSearch =
          !query ||
          recipient.full_name.toLowerCase().includes(query) ||
          recipient.email?.toLowerCase().includes(query) ||
          categoryName.toLowerCase().includes(query)

        const matchesCategory =
          !categoryFilter ||
          recipient.category_id === categoryFilter

        const matchesEmail =
          emailFilter === 'all' ||
          (emailFilter === 'available' && !!recipient.email) ||
          (emailFilter === 'missing' && !recipient.email)

        return (
          matchesSearch &&
          matchesCategory &&
          matchesEmail
        )
      })
      .sort((a, b) =>
        a.full_name.localeCompare(b.full_name) ||
        a.id.localeCompare(b.id)
      )
  }, [
    recipients,
    search,
    categoryFilter,
    emailFilter,
    categoryNames,
  ])

  const pageCount = Math.max(
    1,
    Math.ceil(filtered.length / PAGE_SIZE)
  )

  const currentPage = Math.min(
    page,
    pageCount - 1
  )

  const visibleRecipients = filtered.slice(
    currentPage * PAGE_SIZE,
    (currentPage + 1) * PAGE_SIZE
  )

  const selectedSet = useMemo(
    () => new Set(selectedIds),
    [selectedIds]
  )

  const allVisibleSelected =
    visibleRecipients.length > 0 &&
    visibleRecipients.every(
      (recipient) => selectedSet.has(recipient.id)
    )

  const emailCount = recipients.filter(
    (recipient) => !!recipient.email
  ).length

  const missingEmailCount =
    recipients.length - emailCount

  const selectedEvent = events.find(
    (event) => event.id === eventId
  )

  const archived =
    selectedEvent?.status === 'archived'

  async function selectEvent(id: string) {
    if (busyRef.current || loading) return

    setEventId(id)
    setRecipients([])
    setCategories([])
    setSearch('')
    setCategoryFilter('')
    setEmailFilter('all')
    setSelectedIds([])
    setPage(0)
    setError('')
    setSuccess('')
    setFormOpen(false)

    writeSession(eventStorageKey, id)

    if (!id) return

    busyRef.current = true
    setBusy(true)

    try {
      const [categoryData, recipientData] =
        await Promise.all([
          getCategories(id),
          getRecipients(id),
        ])

      setCategories(categoryData)
      setRecipients(recipientData)
    } catch {
      setError('Unable to load recipients for this event.')
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  async function reloadRecipients() {
    if (!eventId) return

    const data = await getRecipients(eventId)

    setRecipients(data)

    const existingIds = new Set(
      data.map((recipient) => recipient.id)
    )

    setSelectedIds((previous) =>
      previous.filter((id) => existingIds.has(id))
    )
  }

  async function refresh() {
    if (!eventId || busyRef.current) return

    busyRef.current = true
    setBusy(true)
    setError('')
    setSuccess('')

    try {
      const [eventData, categoryData, recipientData] =
        await Promise.all([
          getEvents(),
          getCategories(eventId),
          getRecipients(eventId),
        ])

      setEvents(eventData)
      setCategories(categoryData)
      setRecipients(recipientData)
      setCategoryFilter('')
      setSelectedIds([])
      setPage(0)

      setSuccess('Recipient data refreshed.')
    } catch {
      setError('Unable to refresh recipient data.')
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  function toggleRecipient(id: string) {
    setSelectedIds((previous) =>
      previous.includes(id)
        ? previous.filter((item) => item !== id)
        : [...previous, id]
    )
  }

  function toggleVisible() {
    const ids = visibleRecipients.map(
      (recipient) => recipient.id
    )

    setSelectedIds((previous) => {
      if (allVisibleSelected) {
        return previous.filter(
          (id) => !ids.includes(id)
        )
      }

      return Array.from(
        new Set([...previous, ...ids])
      )
    })
  }

  function openCreate() {
    if (archived || !eventId || !categories.length) {
      return
    }

    setEditingRecipient(null)

    setForm({
      ...emptyForm,
      categoryId:
        categories.length === 1
          ? categories[0].id
          : '',
    })

    setFormError('')
    setFormOpen(true)
  }

  function openEdit(recipient: Recipient) {
    if (archived) return

    setEditingRecipient(recipient)

    setForm({
      fullName: recipient.full_name,
      email: recipient.email || '',
      categoryId: recipient.category_id,
    })

    setFormError('')
    setFormOpen(true)
  }

  async function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (
      busyRef.current ||
      !eventId ||
      archived
    ) return

    setFormError('')
    setSuccess('')
    setError('')

    if (!categories.some(
      (category) => category.id === form.categoryId
    )) {
      setFormError('Select a valid event category.')
      return
    }

    const result = recipientInputSchema.safeParse({
      event_id: eventId,
      category_id: form.categoryId,
      full_name: form.fullName,
      email: form.email || null,
    })

    if (!result.success) {
      setFormError(
        result.error.issues[0]?.message ||
        'Please provide valid recipient information.'
      )

      return
    }

    busyRef.current = true
    setBusy(true)

    try {
      if (editingRecipient) {
        await updateRecipient(
          editingRecipient.id,
          result.data
        )

        setSuccess('Recipient updated successfully.')
      } else {
        await createRecipient(result.data)

        setSuccess('Recipient added successfully.')
      }

      setFormOpen(false)
      setEditingRecipient(null)
      setForm(emptyForm)

      try {
        await reloadRecipients()
      } catch {
        setError(
          'Recipient saved, but the list could not be refreshed. Click Refresh.'
        )
      }
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Unable to save recipient.'
      )
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  async function removeOne(recipient: Recipient) {
    if (busyRef.current || archived) return

    const confirmed = window.confirm(
      `Delete recipient "${recipient.full_name}"?\n\n` +
      'This action cannot be undone.'
    )

    if (!confirmed) return

    busyRef.current = true
    setBusy(true)
    setError('')
    setSuccess('')

    try {
      await deleteRecipient(recipient.id)

      setRecipients((previous) =>
        previous.filter(
          (item) => item.id !== recipient.id
        )
      )

      setSelectedIds((previous) =>
        previous.filter(
          (id) => id !== recipient.id
        )
      )

      setSuccess('Recipient deleted successfully.')
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to delete recipient.'
      )
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  async function removeSelected() {
    if (
      busyRef.current ||
      archived ||
      !eventId ||
      !selectedIds.length
    ) return

    if (selectedIds.length > 10000) {
      setError(
        'Select no more than 10,000 recipients at a time.'
      )
      return
    }

    const confirmed = window.confirm(
      `Permanently delete ${selectedIds.length} selected recipients?\n\n` +
      'Selection may include recipients on other pages or outside the current filter.\n\n' +
      'This action cannot be undone.'
    )

    if (!confirmed) return

    busyRef.current = true
    setBusy(true)
    setError('')
    setSuccess('')

    try {
      const deleted = await deleteSelectedRecipients(
        eventId,
        selectedIds
      )

      setSelectedIds([])

      setSuccess(
        `${deleted} recipient(s) deleted successfully.`
      )

      try {
        await reloadRecipients()
      } catch {
        setError(
          'Deletion completed, but the list could not be refreshed. Click Refresh.'
        )
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to delete selected recipients.'
      )
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-600">
            <Users size={14} />
            RECIPIENT MANAGEMENT
          </div>

          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Recipients
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Organize and manage everyone receiving certificates.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            className={secondaryClass}
            disabled={busy || loading || !eventId}
            onClick={() => void refresh()}
          >
            <RefreshCw
              size={16}
              className={busy ? 'animate-spin' : ''}
            />
            Refresh
          </button>

          <button
            className={primaryClass}
            disabled={
              busy ||
              loading ||
              !eventId ||
              !categories.length ||
              archived
            }
            onClick={openCreate}
          >
            <UserPlus size={17} />
            Add Recipient
          </button>
        </div>
      </header>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          <AlertCircle size={18} className="shrink-0" />
          <span className="flex-1">{error}</span>

          <button
            aria-label="Dismiss error"
            onClick={() => setError('')}
          >
            <X size={17} />
          </button>
        </div>
      )}

      {success && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700"
        >
          <CheckCircle2 size={18} className="shrink-0" />
          <span className="flex-1">{success}</span>

          <button
            aria-label="Dismiss message"
            onClick={() => setSuccess('')}
          >
            <X size={17} />
          </button>
        </div>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <label
          htmlFor="recipient-event"
          className="mb-2 block text-sm font-semibold text-slate-700"
        >
          Select Event
        </label>

        <select
          id="recipient-event"
          className={inputClass}
          value={eventId}
          disabled={busy || loading || formOpen}
          onChange={(e) =>
            void selectEvent(e.target.value)
          }
        >
          <option value="">
            {loading ? 'Loading events...' : 'Choose an event'}
          </option>

          {events.map((event) => (
            <option key={event.id} value={event.id}>
              {event.name}
              {event.status === 'archived' ? ' (Archived)' : ''}
            </option>
          ))}
        </select>
      </section>

      {loading ? (
        <div className="flex items-center justify-center gap-3 p-16 text-slate-500">
          <LoaderCircle className="animate-spin" size={22} />
          Loading recipient workspace...
        </div>
      ) : !eventId ? (
        <section className="flex flex-col items-center rounded-2xl border border-slate-200 bg-white p-14 text-center shadow-sm">
          <Users size={48} className="mb-4 text-indigo-400" />

          <h2 className="text-lg font-bold text-slate-900">
            Select an event to get started
          </h2>

          <p className="mt-2 text-sm text-slate-500">
            View imported recipients or manually add new ones.
          </p>
        </section>
      ) : (
        <>
          {archived && (
            <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
              This event is archived. Recipients are available in read-only mode.
            </p>
          )}

          {!categories.length && !busy && (
            <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
              Create event categories before adding recipients.
            </p>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {[
              {
                title: 'Total Recipients',
                value: recipients.length,
                icon: Users,
                colour: 'text-indigo-600',
              },
              {
                title: 'Email Available',
                value: emailCount,
                icon: Mail,
                colour: 'text-emerald-600',
              },
              {
                title: 'Missing Email',
                value: missingEmailCount,
                icon: MailWarning,
                colour: 'text-amber-600',
              },
            ].map((item) => (
              <section
                key={item.title}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm text-slate-500">
                    {item.title}
                  </p>

                  <item.icon
                    size={20}
                    className={item.colour}
                  />
                </div>

                <p className={`mt-3 text-3xl font-bold ${item.colour}`}>
                  {item.value}
                </p>
              </section>
            ))}
          </div>

          <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="grid gap-3 lg:grid-cols-3">
              <div className="relative">
                <Search
                  size={17}
                  className="absolute left-3 top-3.5 text-slate-400"
                />

                <input
                  aria-label="Search recipients"
                  placeholder="Search name, email or category..."
                  className={`${inputClass} pl-10`}
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value)
                    setPage(0)
                  }}
                />
              </div>

              <select
                aria-label="Filter by category"
                className={inputClass}
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value)
                  setPage(0)
                }}
              >
                <option value="">All Categories</option>

                {categories.map((category) => (
                  <option
                    key={category.id}
                    value={category.id}
                  >
                    {category.name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by email availability"
                className={inputClass}
                value={emailFilter}
                onChange={(e) => {
                  setEmailFilter(e.target.value)
                  setPage(0)
                }}
              >
                <option value="all">All Email Statuses</option>
                <option value="available">Email Available</option>
                <option value="missing">Missing Email</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2 text-sm text-slate-500">
                <Filter size={15} />
                {filtered.length} matching recipients
              </span>

              <button
                className="text-sm font-medium text-indigo-600 hover:underline"
                onClick={() => {
                  setSearch('')
                  setCategoryFilter('')
                  setEmailFilter('all')
                  setPage(0)
                }}
              >
                Clear Filters
              </button>
            </div>

            {selectedIds.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-100 bg-indigo-50 p-4">
                <div>
                  <p className="text-sm font-semibold text-indigo-700">
                    {selectedIds.length} recipients selected
                  </p>

                  <p className="mt-1 text-xs text-indigo-600">
                    Selection is retained across pages and filters.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    className={secondaryClass}
                    disabled={busy}
                    onClick={() => setSelectedIds([])}
                  >
                    Clear Selection
                  </button>

                  <button
                    className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-3 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                    disabled={busy || archived}
                    onClick={() => void removeSelected()}
                  >
                    <Trash2 size={16} />
                    Delete Selected
                  </button>
                </div>
              </div>
            )}

            {filtered.length > 0 && (
              <button
                className="text-sm font-medium text-indigo-600 hover:underline disabled:opacity-50"
                disabled={busy}
                onClick={() =>
                  setSelectedIds((previous) =>
                    Array.from(new Set([
                      ...previous,
                      ...filtered.map(
                        (recipient) => recipient.id
                      ),
                    ]))
                  )
                }
              >
                Select all {filtered.length} matching recipients
              </button>
            )}

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-3">
                      <input
                        type="checkbox"
                        aria-label="Select all recipients on this page"
                        checked={allVisibleSelected}
                        disabled={
                          busy || !visibleRecipients.length
                        }
                        className="h-4 w-4 accent-indigo-600"
                        onChange={toggleVisible}
                      />
                    </th>

                    {[
                      'Recipient Name',
                      'Email Address',
                      'Category',
                      'Source',
                      'Actions',
                    ].map((heading) => (
                      <th
                        key={heading}
                        className="whitespace-nowrap px-4 py-3 font-semibold"
                      >
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {visibleRecipients.map((recipient) => (
                    <tr
                      key={recipient.id}
                      className={`border-t border-slate-100 transition ${
                        selectedSet.has(recipient.id)
                          ? 'bg-indigo-50/60'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="px-4 py-4">
                        <input
                          type="checkbox"
                          aria-label={`Select ${recipient.full_name}`}
                          checked={selectedSet.has(recipient.id)}
                          disabled={busy}
                          className="h-4 w-4 accent-indigo-600"
                          onChange={() =>
                            toggleRecipient(recipient.id)
                          }
                        />
                      </td>

                      <td className="px-4 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-600">
                            {recipient.full_name.slice(0, 2).toUpperCase()}
                          </div>

                          <span className="font-semibold text-slate-900">
                            {recipient.full_name}
                          </span>
                        </div>
                      </td>

                      <td className="px-4 py-4 text-slate-600">
                        {recipient.email || (
                          <span className="inline-flex items-center gap-1 text-xs text-amber-600">
                            <MailWarning size={14} />
                            Missing email
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-4">
                        <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
                          {categoryNames.get(recipient.category_id) ||
                            'Unknown'}
                        </span>
                      </td>

                      <td className="px-4 py-4">
                        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-600">
                          {recipient.import_id
                            ? 'Spreadsheet'
                            : 'Manual'}
                        </span>
                      </td>

                      <td className="px-4 py-4">
                        <div className="flex items-center gap-2">
                          <button
                            aria-label={`Edit ${recipient.full_name}`}
                            title="Edit recipient"
                            disabled={busy || archived}
                            onClick={() => openEdit(recipient)}
                            className="rounded-lg p-2 text-slate-500 hover:bg-indigo-50 hover:text-indigo-600 disabled:opacity-40"
                          >
                            <Pencil size={17} />
                          </button>

                          <button
                            aria-label={`Delete ${recipient.full_name}`}
                            title="Delete recipient"
                            disabled={busy || archived}
                            onClick={() =>
                              void removeOne(recipient)
                            }
                            className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
                          >
                            <Trash2 size={17} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {!visibleRecipients.length && (
                <div className="flex flex-col items-center p-12 text-center">
                  {busy
                    ? <LoaderCircle
                        size={32}
                        className="mb-4 animate-spin text-indigo-500"
                      />
                    : <Users
                        size={36}
                        className="mb-4 text-slate-300"
                      />}

                  <p className="font-semibold text-slate-700">
                    {busy
                      ? 'Loading recipients...'
                      : 'No recipients found'}
                  </p>

                  <p className="mt-2 text-sm text-slate-500">
                    {busy
                      ? 'Please wait.'
                      : recipients.length
                        ? 'Try changing your search or filters.'
                        : 'Import a spreadsheet or add a recipient manually.'}
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-500">
                {filtered.length
                  ? currentPage * PAGE_SIZE + 1
                  : 0}
                {' – '}
                {Math.min(
                  (currentPage + 1) * PAGE_SIZE,
                  filtered.length
                )}
                {' of '}
                {filtered.length} recipients
              </p>

              <div className="flex items-center gap-3">
                <button
                  className={secondaryClass}
                  disabled={currentPage === 0}
                  onClick={() =>
                    setPage(currentPage - 1)
                  }
                >
                  <ChevronLeft size={16} />
                  Previous
                </button>

                <span className="text-xs text-slate-500">
                  Page {currentPage + 1} of {pageCount}
                </span>

                <button
                  className={secondaryClass}
                  disabled={
                    currentPage + 1 >= pageCount
                  }
                  onClick={() =>
                    setPage(currentPage + 1)
                  }
                >
                  Next
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </section>
        </>
      )}

      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-sm">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="recipient-form-title"
            className="w-full max-w-lg rounded-2xl bg-white shadow-2xl"
          >
            <header className="flex items-center justify-between border-b border-slate-100 p-6">
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-indigo-50 p-3 text-indigo-600">
                  {editingRecipient
                    ? <Pencil size={22} />
                    : <UserPlus size={22} />}
                </div>

                <div>
                  <h2
                    id="recipient-form-title"
                    className="text-lg font-bold text-slate-900"
                  >
                    {editingRecipient
                      ? 'Edit Recipient'
                      : 'Add Recipient'}
                  </h2>

                  <p className="text-xs text-slate-500">
                    {selectedEvent?.name}
                  </p>
                </div>
              </div>

              <button
                aria-label="Close recipient form"
                disabled={busy}
                className="rounded-lg p-2 hover:bg-slate-100"
                onClick={() => setFormOpen(false)}
              >
                <X size={20} />
              </button>
            </header>

            <form
              className="space-y-5 p-6"
              onSubmit={submitForm}
            >
              {formError && (
                <p
                  role="alert"
                  className="rounded-xl bg-red-50 p-3 text-sm text-red-700"
                >
                  {formError}
                </p>
              )}

              <label className="block space-y-2">
                <span className="text-sm font-semibold text-slate-700">
                  Full Name *
                </span>

                <input
                  required
                  autoFocus
                  maxLength={200}
                  disabled={busy}
                  className={inputClass}
                  placeholder="Enter recipient's full name"
                  value={form.fullName}
                  onChange={(e) =>
                    setForm((previous) => ({
                      ...previous,
                      fullName: e.target.value,
                    }))
                  }
                />
              </label>

              <label className="block space-y-2">
                <span className="text-sm font-semibold text-slate-700">
                  Email Address (optional)
                </span>

                <input
                  type="email"
                  maxLength={254}
                  disabled={busy}
                  className={inputClass}
                  placeholder="recipient@example.com"
                  value={form.email}
                  onChange={(e) =>
                    setForm((previous) => ({
                      ...previous,
                      email: e.target.value,
                    }))
                  }
                />
              </label>

              <label className="block space-y-2">
                <span className="text-sm font-semibold text-slate-700">
                  Category *
                </span>

                <select
                  required
                  disabled={busy}
                  className={inputClass}
                  value={form.categoryId}
                  onChange={(e) =>
                    setForm((previous) => ({
                      ...previous,
                      categoryId: e.target.value,
                    }))
                  }
                >
                  <option value="">Choose a category</option>

                  {categories.map((category) => (
                    <option
                      key={category.id}
                      value={category.id}
                    >
                      {category.name}
                    </option>
                  ))}
                </select>
              </label>

              <div className="flex justify-end gap-3 border-t border-slate-100 pt-5">
                <button
                  type="button"
                  className={secondaryClass}
                  disabled={busy}
                  onClick={() => setFormOpen(false)}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className={primaryClass}
                  disabled={busy}
                >
                  {busy
                    ? <LoaderCircle
                        size={16}
                        className="animate-spin"
                      />
                    : <CheckCircle2 size={16} />}

                  {busy
                    ? 'Saving...'
                    : editingRecipient
                      ? 'Save Changes'
                      : 'Add Recipient'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  )
}
