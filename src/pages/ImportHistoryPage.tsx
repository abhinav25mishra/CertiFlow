import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import {
  History,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  Copy,
  Download,
  RefreshCw,
  Search,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
  AlertCircle,
} from 'lucide-react'

import Papa from 'papaparse'

import { getEvents } from '../services/event.service'
import { getRecipientImports } from '../services/recipient.service'

import {
  readSession,
  writeSession,
} from '../utils/session-storage'

import type { CertificateEvent } from '../types/event'
import type { RecipientImport } from '../types/recipient'

const PAGE_SIZE = 15

const inputClass =
  'w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:opacity-50'

const buttonClass =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50'

function formatDate(value: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}

export default function HistoryPage(
  { userId }: { userId: string }
) {
  const storageKey = `history-event:${userId}`
  const busyRef = useRef(false)

  const [events, setEvents] =
    useState<CertificateEvent[]>([])

  const [eventId, setEventId] = useState('')

  const [imports, setImports] =
    useState<RecipientImport[]>([])

  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [fileType, setFileType] = useState('all')
  const [resultFilter, setResultFilter] = useState('all')
  const [page, setPage] = useState(0)

  useEffect(() => {
    let active = true

    async function initialize() {
      try {
        const eventData = await getEvents()

        if (!active) return

        setEvents(eventData)

        const savedEvent =
          readSession<string>(storageKey)

        if (
          savedEvent &&
          eventData.some((event) => event.id === savedEvent)
        ) {
          const history =
            await getRecipientImports(savedEvent)

          if (!active) return

          setEventId(savedEvent)
          setImports(history)
        }
      } catch {
        if (active) {
          setError('Unable to load import history.')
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
  }, [storageKey])

  async function selectEvent(id: string) {
    if (busyRef.current || loading) return

    setEventId(id)
    setImports([])
    setError('')
    setSearch('')
    setFileType('all')
    setResultFilter('all')
    setPage(0)

    writeSession(storageKey, id)

    if (!id) return

    busyRef.current = true
    setBusy(true)

    try {
      const history = await getRecipientImports(id)

      setImports(history)
    } catch {
      setError(
        'Unable to retrieve history for the selected event.'
      )
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  async function refreshHistory() {
    if (busyRef.current || !eventId) return

    busyRef.current = true
    setBusy(true)
    setError('')

    try {
      const history =
        await getRecipientImports(eventId)

      setImports(history)
    } catch {
      setError('Unable to refresh import history.')
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  const totals = useMemo(() => {
    return imports.reduce(
      (result, item) => ({
        files: result.files + 1,
        rows: result.rows + item.total_rows,
        imported: result.imported + item.imported_rows,
        invalid: result.invalid + item.invalid_rows,
        duplicates:
          result.duplicates + item.duplicate_rows,
      }),
      {
        files: 0,
        rows: 0,
        imported: 0,
        invalid: 0,
        duplicates: 0,
      }
    )
  }, [imports])

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()

    return imports
      .filter((item) => {
        const matchesSearch =
          !query ||
          item.file_name.toLowerCase().includes(query)

        const matchesType =
          fileType === 'all' ||
          item.file_type === fileType

        const skipped =
          item.total_rows - item.imported_rows

        const matchesResult =
          resultFilter === 'all' ||
          (resultFilter === 'complete' && skipped === 0) ||
          (resultFilter === 'skipped' && skipped > 0)

        return (
          matchesSearch &&
          matchesType &&
          matchesResult
        )
      })
      .sort((a, b) =>
        b.created_at.localeCompare(a.created_at)
      )
  }, [imports, search, fileType, resultFilter])

  const pageCount = Math.max(
    1,
    Math.ceil(filtered.length / PAGE_SIZE)
  )

  const currentPage = Math.min(page, pageCount - 1)

  const visibleImports = filtered.slice(
    currentPage * PAGE_SIZE,
    (currentPage + 1) * PAGE_SIZE
  )

  const selectedEvent = events.find(
    (event) => event.id === eventId
  )

  function exportHistory() {
    if (!filtered.length) return

    const csv = Papa.unparse(
      filtered.map((item) => ({
        'Import ID': item.id,
        Event: selectedEvent?.name || '',
        Filename: item.file_name,
        'File Type': item.file_type.toUpperCase(),
        'Import Date': item.created_at,
        'Total Records': item.total_rows,
        'Valid Records': item.valid_rows,
        'Invalid Records': item.invalid_rows,
        Duplicates: item.duplicate_rows,
        Imported: item.imported_rows,
        Skipped: item.total_rows - item.imported_rows,
      })),
      {
        escapeFormulae: true,
      }
    )

    const blob = new Blob(
      ['\uFEFF', csv],
      { type: 'text/csv;charset=utf-8;' }
    )

    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')

    link.href = url
    link.download =
      `certiflow-import-history-${new Date().toISOString().slice(0, 10)}.csv`

    document.body.appendChild(link)
    link.click()
    link.remove()

    window.setTimeout(() => {
      URL.revokeObjectURL(url)
    }, 1000)
  }

  const cards = [
    {
      label: 'Total Imports',
      value: totals.files,
      icon: FileSpreadsheet,
      colour: 'text-indigo-600',
      background: 'bg-indigo-50',
    },
    {
      label: 'Records Processed',
      value: totals.rows,
      icon: History,
      colour: 'text-blue-600',
      background: 'bg-blue-50',
    },
    {
      label: 'Successfully Imported',
      value: totals.imported,
      icon: CheckCircle2,
      colour: 'text-emerald-600',
      background: 'bg-emerald-50',
    },
    {
      label: 'Invalid Records',
      value: totals.invalid,
      icon: AlertTriangle,
      colour: 'text-red-600',
      background: 'bg-red-50',
    },
    {
      label: 'Duplicates',
      value: totals.duplicates,
      icon: Copy,
      colour: 'text-amber-600',
      background: 'bg-amber-50',
    },
  ]

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-600">
            <History size={14} />
            ACTIVITY HISTORY
          </div>

          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Import History
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Review previous spreadsheet imports and their processing results.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            className={buttonClass}
            disabled={busy || loading || !eventId}
            onClick={() => void refreshHistory()}
          >
            <RefreshCw
              size={16}
              className={busy ? 'animate-spin' : ''}
            />
            Refresh
          </button>

          <button
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            disabled={busy || !filtered.length}
            onClick={exportHistory}
          >
            <Download size={17} />
            Export History
          </button>
        </div>
      </header>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          <AlertCircle size={18} className="shrink-0" />
          {error}
        </div>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <label
          htmlFor="history-event"
          className="mb-2 block text-sm font-semibold text-slate-700"
        >
          Select Event
        </label>

        <select
          id="history-event"
          className={inputClass}
          value={eventId}
          disabled={loading || busy}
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
        <div className="flex items-center justify-center gap-3 p-14 text-slate-500">
          <LoaderCircle className="animate-spin" size={22} />
          Loading import history...
        </div>
      ) : !eventId ? (
        <section className="flex flex-col items-center rounded-2xl border border-slate-200 bg-white p-14 text-center shadow-sm">
          <div className="mb-5 rounded-2xl bg-indigo-50 p-5 text-indigo-500">
            <History size={40} />
          </div>

          <h2 className="text-lg font-bold text-slate-900">
            Select an event to view its history
          </h2>

          <p className="mt-2 text-sm text-slate-500">
            Previous spreadsheet imports will appear here.
          </p>
        </section>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-5">
            {cards.map((item) => (
              <section
                key={item.label}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div
                  className={`mb-4 inline-flex rounded-xl p-3 ${item.background} ${item.colour}`}
                >
                  <item.icon size={19} />
                </div>

                <p className={`text-3xl font-bold ${item.colour}`}>
                  {item.value.toLocaleString('en-IN')}
                </p>

                <p className="mt-2 text-xs font-medium text-slate-500">
                  {item.label}
                </p>
              </section>
            ))}
          </div>

          <div className="rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm text-blue-800">
            History reflects the original import operations.
            Editing or deleting recipients later does not change
            these recorded historical totals.
          </div>

          <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Spreadsheet Import Records
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Read-only records of completed import operations.
              </p>
            </div>

            <div className="grid gap-3 lg:grid-cols-3">
              <div className="relative">
                <Search
                  size={17}
                  className="absolute left-3 top-3.5 text-slate-400"
                />

                <input
                  aria-label="Search import history"
                  className={`${inputClass} pl-10`}
                  placeholder="Search by filename..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value)
                    setPage(0)
                  }}
                />
              </div>

              <select
                aria-label="Filter by file type"
                className={inputClass}
                value={fileType}
                onChange={(e) => {
                  setFileType(e.target.value)
                  setPage(0)
                }}
              >
                <option value="all">All File Types</option>
                <option value="xlsx">Excel (.xlsx)</option>
                <option value="csv">CSV (.csv)</option>
              </select>

              <select
                aria-label="Filter by import result"
                className={inputClass}
                value={resultFilter}
                onChange={(e) => {
                  setResultFilter(e.target.value)
                  setPage(0)
                }}
              >
                <option value="all">All Results</option>
                <option value="complete">All Records Imported</option>
                <option value="skipped">Contains Skipped Records</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-slate-500">
                {filtered.length} matching import records
              </p>

              <button
                className="text-sm font-medium text-indigo-600 hover:underline"
                onClick={() => {
                  setSearch('')
                  setFileType('all')
                  setResultFilter('all')
                  setPage(0)
                }}
              >
                Clear Filters
              </button>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    {[
                      'Spreadsheet',
                      'Import Date',
                      'Total',
                      'Imported',
                      'Invalid',
                      'Duplicates',
                      'Result',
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
                  {visibleImports.map((item) => {
                    const skipped =
                      item.total_rows - item.imported_rows

                    return (
                      <tr
                        key={item.id}
                        className="border-t border-slate-100 hover:bg-slate-50"
                      >
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-3">
                            <div className="rounded-xl bg-emerald-50 p-3 text-emerald-600">
                              <FileSpreadsheet size={20} />
                            </div>

                            <div className="min-w-0">
                              <p className="max-w-56 break-all font-semibold text-slate-900">
                                {item.file_name}
                              </p>

                              <p className="mt-1 text-xs uppercase text-slate-400">
                                {item.file_type}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="whitespace-nowrap px-4 py-4 text-xs text-slate-600">
                          <div className="flex items-center gap-2">
                            <CalendarClock size={15} />
                            {formatDate(item.created_at)}
                          </div>
                        </td>

                        <td className="px-4 py-4 font-medium text-slate-900">
                          {item.total_rows}
                        </td>

                        <td className="px-4 py-4 font-semibold text-emerald-600">
                          {item.imported_rows}
                        </td>

                        <td className="px-4 py-4 text-red-600">
                          {item.invalid_rows}
                        </td>

                        <td className="px-4 py-4 text-amber-600">
                          {item.duplicate_rows}
                        </td>

                        <td className="whitespace-nowrap px-4 py-4">
                          <span
                            className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                              skipped === 0
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-amber-100 text-amber-700'
                            }`}
                          >
                            {skipped === 0
                              ? 'Complete'
                              : `${skipped} skipped`}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>

              {visibleImports.length === 0 && (
                <div className="flex flex-col items-center p-12 text-center">
                  {busy
                    ? <LoaderCircle
                        size={32}
                        className="mb-4 animate-spin text-indigo-500"
                      />
                    : <History
                        size={36}
                        className="mb-4 text-slate-300"
                      />}

                  <h3 className="font-semibold text-slate-700">
                    {busy
                      ? 'Loading history...'
                      : 'No import records found'}
                  </h3>

                  <p className="mt-2 text-sm text-slate-500">
                    {busy
                      ? 'Please wait.'
                      : imports.length
                        ? 'Try changing your filters.'
                        : 'Completed spreadsheet imports will appear here.'}
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-slate-500">
                Page {currentPage + 1} of {pageCount}
              </span>

              <div className="flex gap-2">
                <button
                  className={buttonClass}
                  disabled={currentPage === 0}
                  onClick={() =>
                    setPage(currentPage - 1)
                  }
                >
                  <ChevronLeft size={16} />
                  Previous
                </button>

                <button
                  className={buttonClass}
                  disabled={currentPage + 1 >= pageCount}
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
    </div>
  )
}
