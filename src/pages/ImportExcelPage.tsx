import { useEffect, useMemo, useRef, useState } from 'react'

import {
  readSession,
  writeSession,
  removeSession,
} from '../utils/session-storage'

import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  LoaderCircle,
  UploadCloud,
} from 'lucide-react'

import { getEvents } from '../services/event.service'
import { getCategories } from '../services/category.service'
import { getRecipients } from '../services/recipient.service'
import { importRecipients } from '../services/import.service'

import {
  parseSpreadsheet,
} from '../utils/spreadsheet-parser'

import type {
  ParsedSpreadsheet,
} from '../utils/spreadsheet-parser'

import {
  detectColumnMapping,
} from '../utils/column-mapping'

import {
  validateImport,
  getUnmatchedCategories,
} from '../utils/import-validator'

import {
  downloadImportErrorReport,
  downloadSampleSpreadsheet,
} from '../utils/import-report'

import {
  normalizeCategoryName,
} from '../features/recipients/recipient.schema'

import type { CertificateEvent } from '../types/event'
import type { CertificateCategory } from '../types/category'

import type {
  Recipient,
  ColumnMapping,
  ImportRowStatus,
} from '../types/recipient'

const steps = ['Upload', 'Mapping', 'Review', 'Complete']

const inputClass =
  'w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:opacity-50'

const primaryClass =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50'

const secondaryClass =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50'

const emptyMapping: ColumnMapping = {
  fullName: null,
  email: null,
  category: null,
}

const PAGE_SIZE = 25

interface ImportRecoveryState {
  eventId: string
  spreadsheet: ParsedSpreadsheet | null
  mapping: ColumnMapping
  overrides: Record<string, string>
  step: number
  page: number
  filter: 'all' | ImportRowStatus
  importedCount: number
  pendingImport?: boolean
}

export default function ImportExcelPage(
  { userId }: { userId: string }
) {
  const recoveryKey = `excel-import:${userId}`
  const fileInput = useRef<HTMLInputElement>(null)
  const busyRef = useRef(false)

  const [events, setEvents] = useState<CertificateEvent[]>([])
  const [eventId, setEventId] = useState('')
  const [categories, setCategories] = useState<CertificateCategory[]>([])
  const [existingRecipients, setExistingRecipients] = useState<Recipient[]>([])

  const [spreadsheet, setSpreadsheet] =
    useState<ParsedSpreadsheet | null>(null)

  const [mapping, setMapping] = useState<ColumnMapping>(emptyMapping)

  const [overrides, setOverrides] =
    useState<Record<string, string>>({})

  const [step, setStep] = useState(0)
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState<'all' | ImportRowStatus>('all')
  const [page, setPage] = useState(0)
  const [confirmed, setConfirmed] = useState(false)
  const [importedCount, setImportedCount] = useState(0)

  const [recoveryReady, setRecoveryReady] = useState(false)
  const [recoveryFailed, setRecoveryFailed] = useState(false)
  const [storageWarning, setStorageWarning] = useState('')

  useEffect(() => {
    let active = true

    async function initialize() {
      try {
        const eventData = await getEvents()

        if (!active) return

        setEvents(eventData)

        const saved =
          readSession<ImportRecoveryState>(recoveryKey)

        if (!saved?.eventId) {
          setRecoveryReady(true)
          return
        }

        const selectedEvent = eventData.find(
          (event) =>
            event.id === saved.eventId &&
            event.status !== 'archived'
        )

        if (!selectedEvent) {
          removeSession(recoveryKey)
          setRecoveryReady(true)
          return
        }

        const [categoryData, recipientData] =
          await Promise.all([
            getCategories(saved.eventId),
            getRecipients(saved.eventId),
          ])

        if (!active) return

        setEventId(saved.eventId)
        setCategories(categoryData)
        setExistingRecipients(recipientData)
        setConfirmed(false)

        if (saved.step === 3) {
          setImportedCount(saved.importedCount)
          setStep(3)
          setRecoveryReady(true)
          return
        }

        if (
          saved.spreadsheet &&
          (saved.step === 1 || saved.step === 2)
        ) {
          setSpreadsheet(saved.spreadsheet)
          setMapping(saved.mapping)
          setOverrides(saved.overrides || {})
          setFilter(saved.filter || 'all')
          setPage(saved.page || 0)
          setStep(saved.step)

          if (saved.pendingImport) {
            setError(
              'A previous import was interrupted. ' +
              'The preview has been revalidated against saved recipients. ' +
              'Check the existing records before importing again.'
            )
          }
        }

        setRecoveryReady(true)
      } catch {
        if (active) {
          setRecoveryFailed(true)

          setError(
            'Unable to restore the workspace. ' +
            'Refresh the page to retry. ' +
            'Your previous recovery data has been retained.'
          )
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
  }, [recoveryKey])

  useEffect(() => {
    if (!recoveryReady || busy || recoveryFailed) return

    let active = true

    if (!eventId) {
      removeSession(recoveryKey)
      return
    }

    const saved: ImportRecoveryState = {
      eventId,
      spreadsheet: step === 3 ? null : spreadsheet,
      mapping: step === 3 ? emptyMapping : mapping,
      overrides: step === 3 ? {} : overrides,
      step,
      page,
      filter,
      importedCount,
    }

    const success = writeSession(recoveryKey, saved)

    Promise.resolve().then(() => {
      if (!active) return

      setStorageWarning(
        success
          ? ''
          : 'Browser storage is unavailable or full. ' +
            'Import still works, but refreshing may lose this draft.'
      )
    })

    return () => {
      active = false
    }
  }, [
    recoveryReady,
    recoveryFailed,
    recoveryKey,
    busy,
    eventId,
    spreadsheet,
    mapping,
    overrides,
    step,
    page,
    filter,
    importedCount,
  ])

  const mappingValid =
    mapping.fullName !== null &&
    mapping.category !== null &&
    new Set(
      Object.values(mapping).filter((value) => value !== null)
    ).size ===
    Object.values(mapping).filter((value) => value !== null).length

  const validation = useMemo(() => {
    if (!spreadsheet || !eventId || !mappingValid) {
      return null
    }

    return validateImport({
      eventId,
      spreadsheet,
      mapping,
      categories,
      existingRecipients,
      categoryOverrides: overrides,
    })
  }, [
    spreadsheet,
    eventId,
    mapping,
    mappingValid,
    categories,
    existingRecipients,
    overrides,
  ])

  const unmatched = useMemo(() => {
    if (!validation) return []

    return getUnmatchedCategories(validation.rows)
  }, [validation])

  const filteredRows = useMemo(() => {
    if (!validation) return []

    return validation.rows.filter(
      (row) => filter === 'all' || row.status === filter
    )
  }, [validation, filter])

  const pageCount = Math.max(
    1,
    Math.ceil(filteredRows.length / PAGE_SIZE)
  )

  const currentPage = Math.min(page, pageCount - 1)

  const visibleRows = filteredRows.slice(
    currentPage * PAGE_SIZE,
    (currentPage + 1) * PAGE_SIZE
  )

  function resetImport() {
    removeSession(recoveryKey)
    setSpreadsheet(null)
    setMapping(emptyMapping)
    setOverrides({})
    setStep(0)
    setPage(0)
    setFilter('all')
    setConfirmed(false)
    setError('')
    setImportedCount(0)

    if (fileInput.current) {
      fileInput.current.value = ''
    }
  }

  async function selectEvent(id: string) {
    if (busyRef.current) return

    resetImport()
    setEventId(id)
    setCategories([])
    setExistingRecipients([])

    if (!id) return

    busyRef.current = true
    setBusy(true)

    try {
      const [categoryData, recipientData] = await Promise.all([
        getCategories(id),
        getRecipients(id),
      ])

      setCategories(categoryData)
      setExistingRecipients(recipientData)
    } catch {
      setError('Unable to load event data. Please select the event again.')
      setEventId('')
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  async function uploadFile(file: File) {
    if (busyRef.current || !eventId || !categories.length) return

    busyRef.current = true
    setBusy(true)
    setError('')
    setSpreadsheet(null)
    setOverrides({})
    setConfirmed(false)

    try {
      const parsed = await parseSpreadsheet(file)

      setSpreadsheet(parsed)
      setMapping(detectColumnMapping(parsed.headers))
      setStep(1)
      setPage(0)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to read the spreadsheet.'
      )
    } finally {
      busyRef.current = false
      setBusy(false)

      if (fileInput.current) {
        fileInput.current.value = ''
      }
    }
  }

  function changeMapping(
    field: keyof ColumnMapping,
    value: string
  ) {
    setMapping((previous) => ({
      ...previous,
      [field]: value === '' ? null : Number(value),
    }))

    setOverrides({})
    setPage(0)
    setConfirmed(false)
  }

  function changeCategory(source: string, target: string) {
    setOverrides((previous) => {
      const next = { ...previous }
      const key = normalizeCategoryName(source)

      if (target) {
        next[key] = target
      } else {
        delete next[key]
      }

      return next
    })

    setConfirmed(false)
    setPage(0)
  }

  async function submitImport() {
    if (
      busyRef.current ||
      !spreadsheet ||
      !validation ||
      !validation.validRecipients.length ||
      !confirmed
    ) {
      return
    }

    busyRef.current = true
    setBusy(true)
    setError('')

    writeSession<ImportRecoveryState>(
      recoveryKey,
      {
        eventId,
        spreadsheet,
        mapping,
        overrides,
        step: 2,
        page,
        filter,
        importedCount,
        pendingImport: true,
      }
    )

    try {
      const result = await importRecipients({
        eventId,
        fileName: spreadsheet.fileName,
        fileType: spreadsheet.fileType,
        summary: validation.summary,
        recipients: validation.validRecipients,
      })

      writeSession<ImportRecoveryState>(
        recoveryKey,
        {
          eventId,
          spreadsheet: null,
          mapping: emptyMapping,
          overrides: {},
          step: 3,
          page: 0,
          filter: 'all',
          importedCount: result.importedRows,
        }
      )

      setImportedCount(result.importedRows)
      setStep(3)
    } catch (err) {
      setConfirmed(false)
      setError(
        err instanceof Error
          ? err.message
          : 'Import failed. Check import history before retrying.'
      )
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  const summary = validation?.summary

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-600">
            <FileSpreadsheet size={14} />
            EXCEL AUTOMATION
          </div>

          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Import Recipients
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Upload your spreadsheet and automatically organize event recipients.
          </p>
        </div>

        <button
          className={secondaryClass}
          onClick={() => downloadSampleSpreadsheet()}
        >
          <Download size={16} />
          Sample Spreadsheet
        </button>
      </header>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          {steps.map((label, index) => (
            <div
              key={label}
              className="flex flex-1 flex-col items-center gap-2"
            >
              <div
                className={[
                  'flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold',
                  index < step
                    ? 'bg-emerald-100 text-emerald-600'
                    : index === step
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 text-slate-400',
                ].join(' ')}
              >
                {index < step
                  ? <CheckCircle2 size={20} />
                  : index + 1}
              </div>

              <span
                className={`text-xs font-semibold ${
                  index === step
                    ? 'text-indigo-600'
                    : 'text-slate-500'
                }`}
              >
                {label}
              </span>
            </div>
          ))}
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          <AlertCircle size={19} className="shrink-0" />
          {error}
        </div>
      )}

      {loading && (
        <div className="flex items-center gap-3 rounded-xl border border-indigo-100 bg-indigo-50 p-4 text-sm text-indigo-700">
          <LoaderCircle size={18} className="animate-spin" />
          Restoring your import workspace...
        </div>
      )}

      {storageWarning && (
        <div
          role="status"
          className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800"
        >
          {storageWarning}
        </div>
      )}

      {step === 0 && (
        <section className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div>
            <label
              htmlFor="import-event"
              className="mb-2 block text-sm font-semibold text-slate-700"
            >
              Select Event
            </label>

            <select
              id="import-event"
              value={eventId}
              disabled={busy || loading || recoveryFailed}
              className={inputClass}
              onChange={(e) => void selectEvent(e.target.value)}
            >
              <option value="">
                {loading ? 'Loading events...' : 'Choose an event'}
              </option>

              {events
                .filter((event) => event.status !== 'archived')
                .map((event) => (
                  <option key={event.id} value={event.id}>
                    {event.name}
                  </option>
                ))}
            </select>
          </div>

          {eventId && !busy && categories.length === 0 && (
            <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
              This event has no categories. Create categories before importing.
            </p>
          )}

          {categories.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {categories.map((category) => (
                <span
                  key={category.id}
                  className="rounded-full bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-700"
                >
                  {category.name}
                </span>
              ))}
            </div>
          )}

          <input
            ref={fileInput}
            type="file"
            accept=".xlsx,.csv"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) void uploadFile(file)
            }}
          />

          <div
            onDragOver={(e) => {
              e.preventDefault()
              if (!busy && categories.length) setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDragging(false)

              const file = e.dataTransfer.files[0]
              if (file) void uploadFile(file)
            }}
            className={`flex flex-col items-center rounded-2xl border-2 border-dashed px-6 py-14 text-center transition ${
              dragging
                ? 'border-indigo-500 bg-indigo-50'
                : 'border-slate-200 bg-slate-50'
            }`}
          >
            <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600">
              {busy
                ? <LoaderCircle className="animate-spin" size={30} />
                : <UploadCloud size={30} />}
            </div>

            <h2 className="text-lg font-bold text-slate-900">
              Drag and drop your spreadsheet
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              Excel (.xlsx) or CSV (.csv)
            </p>

            <p className="mt-1 text-xs text-slate-400">
              Maximum 10 MB and 10,000 records
            </p>

            <button
              className={`${primaryClass} mt-6`}
              disabled={
                busy || !eventId || categories.length === 0
              }
              onClick={() => fileInput.current?.click()}
            >
              <UploadCloud size={16} />
              Browse Files
            </button>
          </div>
        </section>
      )}

      {step === 1 && spreadsheet && (
        <section className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-3 rounded-xl bg-emerald-50 p-4">
            <CheckCircle2 size={22} className="text-emerald-600" />

            <div className="min-w-0">
              <p className="break-all font-semibold text-emerald-800">
                {spreadsheet.fileName}
              </p>

              <p className="text-sm text-emerald-600">
                {spreadsheet.rows.length} records detected
              </p>
            </div>
          </div>

          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Map spreadsheet columns
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Review the automatically detected column assignments.
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            {([
              ['fullName', 'Recipient Name *'],
              ['category', 'Category *'],
              ['email', 'Email Address (optional)'],
            ] as const).map(([field, label]) => (
              <label key={field} className="space-y-2">
                <span className="block text-sm font-semibold text-slate-700">
                  {label}
                </span>

                <select
                  className={inputClass}
                  value={mapping[field] ?? ''}
                  onChange={(e) =>
                    changeMapping(field, e.target.value)
                  }
                >
                  <option value="">Not selected</option>

                  {spreadsheet.headers.map((header, index) => (
                    <option key={index} value={index}>
                      {header || `Column ${index + 1}`}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>

          {!mappingValid && (
            <p className="text-sm text-amber-700">
              Select separate columns for name and category. Email is optional.
            </p>
          )}

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  {spreadsheet.headers.map((header, index) => (
                    <th key={index} className="whitespace-nowrap px-4 py-3">
                      {header || `Column ${index + 1}`}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {spreadsheet.rows.slice(0, 5).map((row, index) => (
                  <tr key={index} className="border-t border-slate-100">
                    {spreadsheet.headers.map((_, col) => (
                      <td key={col} className="whitespace-nowrap px-4 py-3 text-slate-700">
                        {row[col] || '—'}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex justify-between gap-3">
            <button
              className={secondaryClass}
              onClick={resetImport}
            >
              <ArrowLeft size={16} />
              Change File
            </button>

            <button
              className={primaryClass}
              disabled={!mappingValid}
              onClick={() => {
                setStep(2)
                setPage(0)
              }}
            >
              Review Records
              <ArrowRight size={16} />
            </button>
          </div>
        </section>
      )}

      {step === 2 && validation && summary && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              ['Total Records', summary.totalRows, 'text-slate-900'],
              ['Valid Records', summary.validRows, 'text-emerald-600'],
              ['Invalid Records', summary.invalidRows, 'text-red-600'],
              ['Duplicates', summary.duplicateRows, 'text-amber-600'],
            ].map(([label, value, colour]) => (
              <div
                key={label}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <p className="text-sm text-slate-500">{label}</p>

                <p className={`mt-2 text-3xl font-bold ${colour}`}>
                  {value}
                </p>
              </div>
            ))}
          </div>

          {summary.missingEmails > 0 && (
            <p className="rounded-xl bg-blue-50 p-4 text-sm text-blue-800">
              {summary.missingEmails} valid recipients have no email address.
              They can receive certificates through manual download,
              but cannot be emailed automatically until an email is added.
            </p>
          )}

          {(unmatched.length > 0 ||
            Object.keys(overrides).length > 0) && (
            <section className="space-y-4 rounded-2xl border border-amber-200 bg-white p-5">
              <h2 className="font-bold text-slate-900">
                Resolve Category Mappings
              </h2>

              <p className="text-sm text-slate-500">
                Match spreadsheet category names with existing event categories.
              </p>

              {Array.from(
                new Set([
                  ...unmatched.map(normalizeCategoryName),
                  ...Object.keys(overrides),
                ])
              ).map((source) => (
                <div
                  key={source}
                  className="grid items-center gap-3 md:grid-cols-2"
                >
                  <span className="break-all text-sm font-medium text-slate-700">
                    {source}
                  </span>

                  <select
                    aria-label={`Map category ${source}`}
                    value={overrides[source] || ''}
                    disabled={busy}
                    className={inputClass}
                    onChange={(e) =>
                      changeCategory(source, e.target.value)
                    }
                  >
                    <option value="">Not mapped</option>

                    {categories.map((category) => (
                      <option
                        key={category.id}
                        value={category.id}
                      >
                        {category.name}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </section>
          )}

          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-slate-900">
                Recipient Preview
              </h2>

              <button
                className={secondaryClass}
                disabled={
                  summary.invalidRows + summary.duplicateRows === 0
                }
                onClick={() =>
                  downloadImportErrorReport(validation.rows)
                }
              >
                <Download size={16} />
                Error Report
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {(['all', 'valid', 'invalid', 'duplicate'] as const)
                .map((status) => (
                  <button
                    key={status}
                    onClick={() => {
                      setFilter(status)
                      setPage(0)
                    }}
                    className={`rounded-lg px-4 py-2 text-sm font-medium capitalize ${
                      filter === status
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {status}
                  </button>
                ))}
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    {['Row', 'Name', 'Email', 'Category', 'Status', 'Details']
                      .map((heading) => (
                        <th
                          key={heading}
                          className="whitespace-nowrap px-4 py-3"
                        >
                          {heading}
                        </th>
                      ))}
                  </tr>
                </thead>

                <tbody>
                  {visibleRows.map((row) => (
                    <tr
                      key={row.rowNumber}
                      className="border-t border-slate-100"
                    >
                      <td className="px-4 py-3 text-slate-500">
                        {row.rowNumber}
                      </td>

                      <td className="px-4 py-3 font-medium text-slate-900">
                        {row.fullName || '—'}
                      </td>

                      <td className="px-4 py-3 text-slate-600">
                        {row.email || '—'}
                      </td>

                      <td className="px-4 py-3 text-slate-600">
                        {categories.find((c) => c.id === row.categoryId)?.name ||
                          row.categoryName || '—'}
                      </td>

                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                            row.status === 'valid'
                              ? 'bg-emerald-100 text-emerald-700'
                              : row.status === 'duplicate'
                                ? 'bg-amber-100 text-amber-700'
                                : 'bg-red-100 text-red-700'
                          }`}
                        >
                          {row.status}
                        </span>
                      </td>

                      <td className="min-w-40 px-4 py-3 text-xs text-slate-500">
                        {row.errors.join('; ') || 'Ready'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {visibleRows.length === 0 && (
                <p className="p-8 text-center text-sm text-slate-500">
                  No records match this filter.
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-500">
                {filteredRows.length} records · Page {currentPage + 1} of {pageCount}
              </p>

              <div className="flex gap-2">
                <button
                  className={secondaryClass}
                  disabled={currentPage === 0}
                  onClick={() => setPage(currentPage - 1)}
                >
                  Previous
                </button>

                <button
                  className={secondaryClass}
                  disabled={currentPage + 1 >= pageCount}
                  onClick={() => setPage(currentPage + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          </section>

          <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <label className="flex items-start gap-3 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={confirmed}
                disabled={busy}
                className="mt-1 h-4 w-4 accent-indigo-600"
                onChange={(e) => setConfirmed(e.target.checked)}
              />

              <span>
                I have reviewed the recipient data and approve importing
                {' '}{summary.validRows} valid records.
                {' '}{summary.invalidRows + summary.duplicateRows}
                {' '}invalid or duplicate records will be skipped.
              </span>
            </label>

            <div className="flex flex-wrap justify-between gap-3">
              <button
                className={secondaryClass}
                disabled={busy}
                onClick={() => {
                  setConfirmed(false)
                  setStep(1)
                }}
              >
                <ArrowLeft size={16} />
                Back to Mapping
              </button>

              <button
                className={primaryClass}
                disabled={busy || !confirmed || summary.validRows === 0}
                onClick={() => void submitImport()}
              >
                {busy
                  ? <LoaderCircle size={16} className="animate-spin" />
                  : <CheckCircle2 size={16} />}

                {busy
                  ? 'Importing...'
                  : `Import ${summary.validRows} Recipients`}
              </button>
            </div>
          </section>
        </div>
      )}

      {step === 3 && (
        <section className="flex flex-col items-center rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center shadow-sm">
          <div className="mb-6 flex h-24 w-24 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
            <CheckCircle2 size={50} />
          </div>

          <h2 className="text-2xl font-bold text-slate-900">
            Import Completed
          </h2>

          <p className="mt-4 text-5xl font-bold text-emerald-600">
            {importedCount}
          </p>

          <p className="mt-2 text-slate-600">
            Recipients successfully saved
          </p>

          <p className="mt-4 max-w-md text-sm text-slate-500">
            Your recipients are now stored in CertiFlow and associated
            with their corresponding event categories.
          </p>

          <button
            className={`${primaryClass} mt-8`}
            onClick={() => void selectEvent(eventId)}
          >
            <FileSpreadsheet size={16} />
            Import Another Spreadsheet
          </button>
        </section>
      )}
    </div>
  )
}
