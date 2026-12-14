import { getSettings } from '../services/settings.service'
import {
  useEffect,
  useRef,
  useState,
} from 'react'

import {
  Mail,
  Send,
  Users,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  FileText,
  Eye,
  Search,
  ShieldCheck,
  Loader2,
  RotateCcw,
} from 'lucide-react'

import { getEvents } from '../services/event.service'
import { getRecipients } from '../services/recipient.service'
import { getCategories } from '../services/category.service'
import { getCertificates } from '../services/certificate.service'
import { getTemplateAssignments } from '../services/template.service'

import {
  getDistributionConfig,
  getDistributions,
  distributeCertificate,
} from '../services/distribution.service'

import {
  buildDistributionCandidates,
  isDistributionEnabled,
} from '../features/distribution/distribution-eligibility'

import type {
  DistributionCandidate,
  DistributionReadiness,
} from '../features/distribution/distribution-eligibility'

import {
  normalizeEmail,
  personalizeEmail,
  validatePersonalizedEmail,
} from '../features/distribution/email-template'

import {
  DEFAULT_EMAIL_TEMPLATE,
} from '../types/distribution'

import type {
  DistributionConfig,
  DistributionResult,
  EmailTemplate,
} from '../types/distribution'

import type {
  CertificateEvent,
} from '../types/event'

const PAGE_SIZE = 10

const STATUS_LABELS: Record<
  DistributionReadiness,
  string
> = {
  ready: 'Ready',
  'missing-email': 'Missing email',
  'missing-certificate': 'Not generated',
  'outdated-certificate': 'Needs regeneration',
  oversized: 'PDF too large',
  archived: 'Archived event',
  simulated: 'Simulated',
  accepted: 'Accepted',
  failed: 'Failed',
  processing: 'Processing',
  unknown: 'Unresolved',
}

function getStatusClass(
  status: DistributionReadiness
): string {
  if (
    status === 'accepted' ||
    status === 'simulated'
  ) {
    return 'bg-emerald-50 text-emerald-700'
  }

  if (status === 'ready') {
    return 'bg-indigo-50 text-indigo-700'
  }

  if (status === 'failed') {
    return 'bg-red-50 text-red-700'
  }

  if (
    status === 'processing' ||
    status === 'unknown'
  ) {
    return 'bg-amber-50 text-amber-700'
  }

  return 'bg-slate-100 text-slate-600'
}

function readSelectedEvent(userId: string): string {
  try {
    return sessionStorage.getItem(
      `certiflow:session:v1:distribution:${userId}`
    ) ?? ''
  } catch {
    return ''
  }
}

interface ProcessingResult {
  recipientName: string
  status: DistributionResult['status'] | 'error'
  message: string
}

interface ReviewState {
  candidates: DistributionCandidate[]
  template: EmailTemplate
  retry: boolean
}

const inputClass =
  'w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:opacity-60'

const buttonClass =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50'

const primaryClass =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50'

export default function DistributionPage({
  userId,
}: {
  userId: string
}) {
  const [events, setEvents] =
    useState<CertificateEvent[]>([])

  const [eventId, setEventId] = useState(
    () => readSelectedEvent(userId)
  )

  const [config, setConfig] =
    useState<DistributionConfig | null>(null)

  const [rows, setRows] =
    useState<DistributionCandidate[]>([])

  const [template, setTemplate] =
    useState<EmailTemplate>({
      ...DEFAULT_EMAIL_TEMPLATE,
    })

  const [defaultTemplate, setDefaultTemplate] =
    useState<EmailTemplate>({ ...DEFAULT_EMAIL_TEMPLATE })

  const settingsInitialized = useRef(false)

  const [selected, setSelected] =
    useState<Set<string>>(new Set())

  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] =
    useState('all')

  const [statusFilter, setStatusFilter] =
    useState('all')

  const [page, setPage] = useState(1)

  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [refreshKey, setRefreshKey] =
    useState(0)

  const [review, setReview] =
    useState<ReviewState | null>(null)

  const [previewIndex, setPreviewIndex] =
    useState(0)

  const [confirmed, setConfirmed] =
    useState(false)

  const [results, setResults] =
    useState<ProcessingResult[]>([])

  const [progress, setProgress] = useState({
    total: 0,
    processed: 0,
    current: '',
  })

  const stopRequested = useRef(false)
  const processingLock = useRef(false)

  const activeEvent = events.find(
    item => item.id === eventId
  )

  useEffect(() => {
    stopRequested.current = false

    return () => {
      stopRequested.current = true
    }
  }, [])

  useEffect(() => {
    let active = true

    async function load() {
      try {
        const [
          availableEvents,
          serverConfig,
          settings,
        ] = await Promise.all([
          getEvents(),
          getDistributionConfig(),
          getSettings(),
        ])

        if (!active) return

        const savedTemplate = {
          subject: settings.email_subject,
          body: settings.email_body,
        }

        setDefaultTemplate(savedTemplate)

        if (!settingsInitialized.current) {
          setTemplate(savedTemplate)
          settingsInitialized.current = true
        }

        if (
          !eventId ||
          !availableEvents.some(
            event => event.id === eventId
          )
        ) {
          setEvents(availableEvents)
          setConfig(serverConfig)
          setRows([])
          setSelected(new Set())
          setLoading(false)
          return
        }

        const event = availableEvents.find(
          item => item.id === eventId
        )!

        const [
          recipients,
          certificates,
          categories,
          distributions,
        ] = await Promise.all([
          getRecipients(eventId),
          getCertificates(eventId),
          getCategories(eventId),
          getDistributions(eventId),
        ])

        const assignments =
          await getTemplateAssignments(
            categories.map(item => item.id)
          )

        if (!active) return

        setEvents(availableEvents)
        setConfig(serverConfig)

        setRows(
          buildDistributionCandidates(
            event,
            recipients,
            certificates,
            categories,
            assignments,
            distributions,
            serverConfig
          )
        )

        setSelected(new Set())
        setPage(1)
        setLoading(false)

      } catch (reason) {
        if (!active) return

        setError(
          reason instanceof Error
            ? reason.message
            : 'Unable to load distribution data.'
        )

        setConfig(null)
        setRows([])
        setLoading(false)
      }
    }

    void load()

    return () => {
      active = false
    }
  }, [eventId, refreshKey])

  function changeEvent(id: string) {
    setEventId(id)
    setLoading(true)
    setRows([])
    setSelected(new Set())
    setSearch('')
    setCategoryFilter('all')
    setStatusFilter('all')
    setError('')
    setNotice('')
    setResults([])
    setPage(1)
    setReview(null)

    try {
      if (id) {
        sessionStorage.setItem(
          `certiflow:session:v1:distribution:${userId}`,
          id
        )
      } else {
        sessionStorage.removeItem(
          `certiflow:session:v1:distribution:${userId}`
        )
      }
    } catch {
      // Event selection still works without storage.
    }
  }

  function refresh() {
    setLoading(true)
    setError('')
    setReview(null)
    setConfirmed(false)
    setSelected(new Set())
    setRefreshKey(value => value + 1)
  }

  const categories = Array.from(
    new Map(
      rows
        .filter(row => row.category)
        .map(row => [
          row.category!.id,
          row.category!.name,
        ])
    ),
    ([id, name]) => ({ id, name })
  )

  const filtered = rows.filter(row => {
    const query = search.trim().toLowerCase()

    const matchesSearch = [
      row.recipient.full_name,
      row.recipient.email ?? '',
      row.category?.name ?? '',
    ].some(value =>
      value.toLowerCase().includes(query)
    )

    return matchesSearch &&
      (
        categoryFilter === 'all' ||
        row.recipient.category_id === categoryFilter
      ) &&
      (
        statusFilter === 'all' ||
        row.readiness === statusFilter
      )
  })

  const eligible = rows.filter(
    row => row.canSend
  )

  const matchingEligible = filtered.filter(
    row => row.canSend
  )

  const selectedCandidates = eligible.filter(
    row => selected.has(row.recipient.id)
  )

  const pageCount = Math.max(
    1,
    Math.ceil(filtered.length / PAGE_SIZE)
  )

  const currentPage = Math.min(page, pageCount)

  const visibleRows = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  )

  function toggleRecipient(id: string) {
    setSelected(previous => {
      const next = new Set(previous)

      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }

      return next
    })
  }

  function selectMatching() {
    setSelected(previous => {
      const next = new Set(previous)

      matchingEligible.forEach(row => {
        next.add(row.recipient.id)
      })

      return next
    })
  }

  function openReview(
    candidates: DistributionCandidate[],
    retry = false
  ) {
    setError('')
    setNotice('')

    if (
      !isDistributionEnabled(config) ||
      !activeEvent ||
      candidates.length === 0 ||
      loading ||
      busy
    ) {
      return
    }

    if (config?.mode === 'test' && candidates.length !== 1) {
      setError('Test mode allows one certificate at a time.')
      return
    }

    let message = { ...template }

    if (retry) {
      const previous = candidates[0].distribution

      if (
        candidates.length !== 1 ||
        !previous ||
        candidates[0].readiness !== 'failed' ||
        previous.attempt_count >= 10
      ) {
        return
      }

      if (
        /\{\{(name|event|category)\}\}/.test(
          previous.email_subject
        ) ||
        /\{\{(name|event|category)\}\}/.test(
          previous.email_body
        )
      ) {
        setError(
          'Original message contains unresolved variables. Review history before retrying.'
        )
        return
      }

      message = {
        subject: previous.email_subject,
        body: previous.email_body,
      }
    }

    try {
      candidates.forEach(row => {
        if (!row.certificate || !row.category) {
          throw new Error(
            'Certificate or category is missing.'
          )
        }

        validatePersonalizedEmail(
          message.subject,
          message.body,
          {
            name: row.recipient.full_name,
            event: activeEvent.name,
            category: row.category.name,
          }
        )
      })

      setReview({
        candidates: [...candidates],
        template: message,
        retry,
      })

      setPreviewIndex(0)
      setConfirmed(false)

    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : 'Invalid email message.'
      )
    }
  }

  async function processReview() {
    if (
      !review ||
      !confirmed ||
      !config ||
      !isDistributionEnabled(config) ||
      processingLock.current
    ) {
      return
    }

    processingLock.current = true
    stopRequested.current = false

    const batch = review

    setBusy(true)
    setReview(null)
    setConfirmed(false)
    setResults([])
    setError('')
    setNotice('')

    setProgress({
      total: batch.candidates.length,
      processed: 0,
      current: '',
    })

    let processed = 0
    let failed = false

    try {
      const latestConfig =
        await getDistributionConfig()

      if (
        !isDistributionEnabled(latestConfig) ||
        latestConfig.mode !== config.mode ||
        latestConfig.testEmail !== config.testEmail ||
        latestConfig.senderName !== config.senderName ||
        latestConfig.senderEmail !== config.senderEmail
      ) {
        throw new Error(
          'Server mode changed. Processing stopped.'
        )
      }

      for (const row of batch.candidates) {
        if (stopRequested.current) break

        if (!row.certificate) {
          throw new Error(
            'Certificate is missing.'
          )
        }

        setProgress({
          total: batch.candidates.length,
          processed,
          current: row.recipient.full_name,
        })

        try {
          const result =
            await distributeCertificate({
              action: 'send',
              certificateId: row.certificate.id,
              expectedRevision:
                row.certificate.revision,
              expectedEmail:
                normalizeEmail(row.recipient.email),
              expectedMode: config.mode,
              expectedSenderName: config.senderName,
              expectedSenderEmail: config.senderEmail,
              expectedTestEmail: config.testEmail ?? undefined,
              subject: batch.template.subject,
              body: batch.template.body,
              retry: batch.retry,
              confirmed: true,
            })

          setResults(previous => [
            ...previous,
            {
              recipientName: row.recipient.full_name,
              status: result.status,
              message: result.message,
            },
          ])

        } catch (reason) {
          failed = true

          setResults(previous => [
            ...previous,
            {
              recipientName: row.recipient.full_name,
              status: 'error',
              message:
                reason instanceof Error
                  ? reason.message
                  : 'Request failed. Check history.',
            },
          ])
        }

        processed++

        setProgress({
          total: batch.candidates.length,
          processed,
          current: '',
        })

        // Stop on errors; never automatically retry
        // an uncertain distribution request.
        if (failed) break

        if (
          config.mode !== 'simulation' &&
          !stopRequested.current &&
          processed < batch.candidates.length
        ) {
          await new Promise<void>(resolve =>
            setTimeout(resolve, 3200)
          )
        }
      }

      setNotice(
        failed
          ? 'Processing stopped after an error. Review history before retrying.'
          : stopRequested.current
            ? 'Processing stopped. Completed results were retained.'
            : config.mode === 'simulation'
              ? 'Simulation completed. No actual emails were sent.'
              : 'Distribution completed. Review provider acceptance results.'
      )

    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : 'Unable to complete batch.'
      )

    } finally {
      processingLock.current = false
      setBusy(false)
      setLoading(true)
      setSelected(new Set())
      setRefreshKey(value => value + 1)
    }
  }

  const previewRow =
    review?.candidates[previewIndex]

  const previewVariables = {
    name: previewRow?.recipient.full_name ?? '',
    event: activeEvent?.name ?? '',
    category: previewRow?.category?.name ?? '',
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Certificate Distribution
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Compose and distribute personalized certificates.
          </p>
        </div>

        <button
          type="button"
          className={buttonClass}
          onClick={refresh}
          disabled={loading || busy}
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </header>

      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
        <ShieldCheck
          size={22}
          className="shrink-0 text-amber-600"
        />

        <div>
          <p className="font-semibold text-amber-900">
            {!isDistributionEnabled(config)
              ? 'Distribution unavailable'
              : config?.mode === 'simulation'
                ? 'Simulation mode is active'
                : config?.mode === 'test'
                  ? 'Test email mode is active'
                  : 'Live email distribution is active'}
          </p>

          <p className="mt-1 text-sm text-amber-800">
            {!isDistributionEnabled(config)
              ? 'Email provider configuration is incomplete.'
              : config?.mode === 'simulation'
                ? 'No actual emails will be sent.'
                : config?.mode === 'test'
                  ? `One certificate at a time will be sent to ${config.testEmail}.`
                  : 'Actual emails will be sent to selected recipient addresses.'}
          </p>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          <AlertCircle
            size={20}
            className="shrink-0"
          />
          <span className="whitespace-pre-wrap">
            {error}
          </span>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="rounded-xl border border-indigo-200 bg-indigo-50 p-4 text-sm text-indigo-800"
        >
          {notice}
        </div>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <label
          htmlFor="distribution-event"
          className="mb-2 block text-sm font-medium text-slate-700"
        >
          Select event
        </label>

        <select
          id="distribution-event"
          className={inputClass}
          value={eventId}
          disabled={loading || busy}
          onChange={event =>
            changeEvent(event.target.value)
          }
        >
          <option value="">
            Choose an event
          </option>

          {events.map(event => (
            <option
              key={event.id}
              value={event.id}
            >
              {event.name}
              {event.status === 'archived'
                ? ' (Archived)'
                : ''}
            </option>
          ))}
        </select>
      </section>

      {loading && (
        <div className="flex items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white p-12 text-slate-500">
          <Loader2
            size={22}
            className="animate-spin"
          />
          Loading distribution data...
        </div>
      )}

      {!loading && !activeEvent && (
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-14 text-center">
          <Mail
            size={40}
            className="mx-auto text-indigo-400"
          />

          <h2 className="mt-4 text-lg font-semibold text-slate-800">
            Select an event
          </h2>

          <p className="mt-2 text-sm text-slate-500">
            Choose an event to view certificate distribution eligibility.
          </p>
        </div>
      )}

      {!loading && activeEvent && (
        <>
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            {[
              {
                label: 'Total recipients',
                value: rows.length,
                Icon: Users,
              },
              {
                label: 'Ready to process',
                value: eligible.length,
                Icon: Mail,
              },
              {
                label: config?.mode === 'simulation' ? 'Simulated' : 'Accepted',
                value: rows.filter(
                  row =>
                    (row.readiness === 'simulated' || row.readiness === 'accepted')
                ).length,
                Icon: CheckCircle2,
              },
              {
                label: 'Other statuses',
                value: rows.filter(
                  row =>
                    !row.canSend &&
                    row.readiness !== 'simulated' && row.readiness !== 'accepted'
                ).length,
                Icon: FileText,
              },
            ].map(({ label, value, Icon }) => (
              <div
                key={label}
                className="rounded-xl border border-slate-200 bg-white p-5"
              >
                <div className="flex items-center justify-between gap-2 text-sm text-slate-500">
                  {label}
                  <Icon
                    size={19}
                    className="text-indigo-600"
                  />
                </div>

                <p className="mt-4 text-3xl font-bold text-slate-900">
                  {value}
                </p>
              </div>
            ))}
          </div>

          <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
            <div>
              <h2 className="font-semibold text-slate-900">
                Email composition
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Customize the message for your event recipients.
              </p>
            </div>

            <div className="flex flex-wrap gap-2 text-xs">
              {[
                '{{name}}',
                '{{event}}',
                '{{category}}',
              ].map(variable => (
                <code
                  key={variable}
                  className="rounded-md bg-indigo-50 px-3 py-1.5 text-indigo-700"
                >
                  {variable}
                </code>
              ))}
            </div>

            <label className="block space-y-2">
              <span className="text-sm font-medium text-slate-700">
                Email subject
              </span>

              <input
                className={inputClass}
                value={template.subject}
                maxLength={200}
                disabled={busy}
                onChange={event =>
                  setTemplate(previous => ({
                    ...previous,
                    subject: event.target.value,
                  }))
                }
              />
            </label>

            <label className="block space-y-2">
              <span className="text-sm font-medium text-slate-700">
                Email message
              </span>

              <textarea
                className={`${inputClass} resize-y`}
                rows={8}
                maxLength={10000}
                disabled={busy}
                value={template.body}
                onChange={event =>
                  setTemplate(previous => ({
                    ...previous,
                    body: event.target.value,
                  }))
                }
              />
            </label>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-slate-400">
                {template.body.length}/10000 characters
              </span>

              <button
                type="button"
                className={buttonClass}
                disabled={busy}
                onClick={() =>
                  setTemplate({
                    ...defaultTemplate,
                  })
                }
              >
                <RotateCcw size={15} />
                Restore saved email defaults
              </button>
            </div>
          </section>

          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="space-y-4 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-semibold text-slate-900">
                    Distribution recipients
                  </h2>

                  <p className="mt-1 text-sm text-slate-500">
                    Select eligible certificates for processing.
                  </p>
                </div>

                <span className="rounded-full bg-indigo-50 px-3 py-1.5 text-sm font-medium text-indigo-700">
                  {selectedCandidates.length} selected
                </span>
              </div>

              <div className="grid gap-3 md:grid-cols-3">
                <label className="relative">
                  <Search
                    size={17}
                    className="absolute left-3 top-3 text-slate-400"
                  />

                  <input
                    aria-label="Search recipients"
                    className={`${inputClass} pl-9`}
                    placeholder="Search recipients..."
                    value={search}
                    disabled={busy}
                    onChange={event => {
                      setSearch(event.target.value)
                      setPage(1)
                    }}
                  />
                </label>

                <select
                  aria-label="Filter by category"
                  className={inputClass}
                  value={categoryFilter}
                  disabled={busy}
                  onChange={event => {
                    setCategoryFilter(
                      event.target.value
                    )
                    setPage(1)
                  }}
                >
                  <option value="all">
                    All categories
                  </option>

                  {categories.map(category => (
                    <option
                      key={category.id}
                      value={category.id}
                    >
                      {category.name}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter by status"
                  className={inputClass}
                  value={statusFilter}
                  disabled={busy}
                  onChange={event => {
                    setStatusFilter(
                      event.target.value
                    )
                    setPage(1)
                  }}
                >
                  <option value="all">
                    All statuses
                  </option>

                  {Object.entries(STATUS_LABELS)
                    .map(([key, label]) => (
                      <option
                        key={key}
                        value={key}
                      >
                        {label}
                      </option>
                    ))}
                </select>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className={buttonClass}
                  disabled={
                    busy ||
                    matchingEligible.length === 0
                  }
                  onClick={selectMatching}
                >
                  Select matching (
                  {matchingEligible.length})
                </button>

                <button
                  type="button"
                  className={buttonClass}
                  disabled={busy || selected.size === 0}
                  onClick={() =>
                    setSelected(new Set())
                  }
                >
                  Clear selection
                </button>

                <button
                  type="button"
                  className={primaryClass}
                  disabled={
                    busy ||
                    !isDistributionEnabled(config) ||
                    selectedCandidates.length === 0
                  }
                  onClick={() =>
                    openReview(selectedCandidates)
                  }
                >
                  <Eye size={17} />
                  Review selected
                </button>

                <button
                  type="button"
                  className={primaryClass}
                  disabled={
                    busy ||
                    !isDistributionEnabled(config) ||
                    eligible.length === 0
                  }
                  onClick={() =>
                    openReview(eligible)
                  }
                >
                  <Send size={16} />
                  Review all ready ({eligible.length})
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-y border-slate-200 bg-slate-50 text-xs font-medium uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">
                      Select
                    </th>
                    <th className="px-4 py-3">
                      Recipient
                    </th>
                    <th className="px-4 py-3">
                      Category
                    </th>
                    <th className="px-4 py-3">
                      Revision
                    </th>
                    <th className="px-4 py-3">
                      Status
                    </th>
                    <th className="px-4 py-3">
                      Action
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {visibleRows.map(row => (
                    <tr
                      key={row.recipient.id}
                      className="hover:bg-slate-50"
                    >
                      <td className="px-4 py-4">
                        <input
                          type="checkbox"
                          aria-label={
                            `Select ${row.recipient.full_name}`
                          }
                          className="h-4 w-4 accent-indigo-600"
                          disabled={
                            busy || !row.canSend
                          }
                          checked={
                            selected.has(
                              row.recipient.id
                            )
                          }
                          onChange={() =>
                            toggleRecipient(
                              row.recipient.id
                            )
                          }
                        />
                      </td>

                      <td className="px-4 py-4">
                        <p className="font-medium text-slate-900">
                          {row.recipient.full_name}
                        </p>

                        <p className="mt-1 break-all text-xs text-slate-500">
                          {row.recipient.email ||
                            'No email address'}
                        </p>
                      </td>

                      <td className="px-4 py-4 text-slate-600">
                        {row.category?.name || '—'}
                      </td>

                      <td className="px-4 py-4 text-slate-600">
                        {row.certificate
                          ? `v${row.certificate.revision}`
                          : '—'}
                      </td>

                      <td className="px-4 py-4">
                        <span
                          className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${
                            getStatusClass(
                              row.readiness
                            )
                          }`}
                        >
                          {STATUS_LABELS[
                            row.readiness
                          ]}
                        </span>

                        {row.distribution?.error_message && (
                          <p className="mt-2 max-w-48 text-xs text-slate-500">
                            {
                              row.distribution
                                .error_message
                            }
                          </p>
                        )}
                      </td>

                      <td className="px-4 py-4">
                        {row.canSend ? (
                          <button
                            type="button"
                            className={buttonClass}
                            disabled={busy}
                            onClick={() =>
                              openReview([row])
                            }
                          >
                            <Eye size={15} />
                            Review
                          </button>
                        ) : (
                          row.readiness === 'failed' &&
                          isDistributionEnabled(config) &&
                          (
                            row.distribution
                              ?.attempt_count ?? 10
                          ) < 10
                        ) ? (
                          <button
                            type="button"
                            className={buttonClass}
                            disabled={busy}
                            onClick={() =>
                              openReview([row], true)
                            }
                          >
                            <RotateCcw size={15} />
                            Review retry
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">
                            —
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {filtered.length === 0 && (
              <div className="p-10 text-center text-sm text-slate-500">
                No recipients match the current filters.
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 p-4 text-sm">
              <span className="text-slate-500">
                {filtered.length} matching recipients
              </span>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  className={buttonClass}
                  disabled={
                    busy || currentPage <= 1
                  }
                  onClick={() =>
                    setPage(currentPage - 1)
                  }
                >
                  Previous
                </button>

                <span className="text-slate-600">
                  {currentPage} / {pageCount}
                </span>

                <button
                  type="button"
                  className={buttonClass}
                  disabled={
                    busy ||
                    currentPage >= pageCount
                  }
                  onClick={() =>
                    setPage(currentPage + 1)
                  }
                >
                  Next
                </button>
              </div>
            </div>
          </section>
        </>
      )}

      {progress.total > 0 && (
        <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold text-slate-900">
                Distribution progress
              </h2>

              <p
                role="status"
                className="mt-1 text-sm text-slate-500"
              >
                {progress.processed} of {progress.total} processed
              </p>
            </div>

            {busy && (
              <button
                type="button"
                className={buttonClass}
                onClick={() => {
                  stopRequested.current = true

                  setNotice(
                    'Stop requested. The current request will finish first.'
                  )
                }}
              >
                Stop after current
              </button>
            )}
          </div>

          <progress
            aria-label="Distribution progress"
            className="h-3 w-full accent-indigo-600"
            value={progress.processed}
            max={progress.total}
          />

          {busy && progress.current && (
            <p className="flex items-center gap-2 text-sm text-indigo-700">
              <Loader2
                size={16}
                className="animate-spin"
              />
              Processing {progress.current}
            </p>
          )}

          <div className="grid grid-cols-3 gap-3 text-center">
            {[
              {
                label: config?.mode === 'simulation' ? 'Simulated' : 'Accepted',
                value: results.filter(
                  item =>
                    (item.status === 'simulated' || item.status === 'accepted')
                ).length,
              },
              {
                label: 'Skipped',
                value: results.filter(
                  item =>
                    item.status === 'skipped'
                ).length,
              },
              {
                label: 'Errors',
                value: results.filter(
                  item =>
                    item.status === 'error'
                ).length,
              },
            ].map(item => (
              <div
                key={item.label}
                className="rounded-lg bg-slate-50 p-3"
              >
                <p className="text-xl font-bold text-slate-900">
                  {item.value}
                </p>

                <p className="text-xs text-slate-500">
                  {item.label}
                </p>
              </div>
            ))}
          </div>

          <div className="max-h-72 divide-y divide-slate-100 overflow-auto">
            {results.map((item, index) => (
              <div
                key={index}
                className="flex items-start gap-3 py-3"
              >
                {item.status === 'error' ? (
                  <AlertCircle
                    size={20}
                    className="shrink-0 text-red-500"
                  />
                ) : (
                  <CheckCircle2
                    size={20}
                    className="shrink-0 text-emerald-500"
                  />
                )}

                <div>
                  <p className="text-sm font-medium text-slate-800">
                    {item.recipientName}
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    {item.message}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {review && previewRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="distribution-review-title"
            className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-xl"
          >
            <header className="border-b border-slate-200 p-5">
              <h2
                id="distribution-review-title"
                className="text-lg font-bold text-slate-900"
              >
                Review certificate distribution
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                {review.candidates.length} certificate(s) selected
              </p>
            </header>

            <div className="space-y-5 p-5">
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                {config?.mode === 'simulation'
                  ? 'Simulation only. No actual email will be sent.'
                  : config?.mode === 'test'
                    ? `Actual test email will be sent to ${config.testEmail}.`
                    : 'LIVE MODE: Actual emails will be sent to the selected recipients.'}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  className={buttonClass}
                  disabled={previewIndex === 0}
                  onClick={() =>
                    setPreviewIndex(value => value - 1)
                  }
                >
                  Previous recipient
                </button>

                <span className="text-sm text-slate-500">
                  {previewIndex + 1} of {
                    review.candidates.length
                  }
                </span>

                <button
                  type="button"
                  className={buttonClass}
                  disabled={
                    previewIndex >=
                    review.candidates.length - 1
                  }
                  onClick={() =>
                    setPreviewIndex(value => value + 1)
                  }
                >
                  Next recipient
                </button>
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-200">
                <div className="space-y-3 bg-slate-50 p-4 text-sm">
                  <div className="break-all">
                    <span className="font-medium text-slate-500">
                      To:
                    </span>{' '}
                    {config?.mode === 'test' ? config.testEmail : previewRow.recipient.email}
                  </div>

                  <div>
                    <span className="font-medium text-slate-500">
                      Subject:
                    </span>{' '}
                    {personalizeEmail(
                      review.template.subject,
                      previewVariables
                    )}
                  </div>
                </div>

                <div className="min-h-32 whitespace-pre-wrap break-words border-y border-slate-200 p-5 text-sm leading-relaxed text-slate-700">
                  {personalizeEmail(
                    review.template.body,
                    previewVariables
                  )}
                </div>

                <div className="flex items-center gap-3 p-4">
                  <FileText
                    size={28}
                    className="shrink-0 text-red-500"
                  />

                  <div className="min-w-0">
                    <p className="break-words text-sm font-medium text-slate-800">
                      Certificate — {
                        previewRow.recipient.full_name
                      }.pdf
                    </p>

                    <p className="text-xs text-slate-500">
                      Revision {
                        previewRow.certificate?.revision
                      } · {
                        (
                          (
                            previewRow.certificate
                              ?.file_size ?? 0
                          ) / 1024
                        ).toFixed(1)
                      } KB
                    </p>
                  </div>
                </div>
              </div>

              <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 p-4">
                <input
                  type="checkbox"
                  checked={confirmed}
                  className="mt-1 h-4 w-4 accent-indigo-600"
                  onChange={event =>
                    setConfirmed(
                      event.target.checked
                    )
                  }
                />

                <span className="text-sm text-slate-700">
                  I have reviewed the selected recipients and message.
                  {config?.mode === 'simulation'
                    ? ' I confirm this simulation.'
                    : config?.mode === 'test'
                      ? ` I authorize sending a test email to ${config.testEmail}.`
                      : ' I authorize sending actual certificate emails to the selected recipients.'}
                </span>
              </label>
            </div>

            <footer className="flex flex-wrap justify-end gap-3 border-t border-slate-200 p-5">
              <button
                type="button"
                className={buttonClass}
                onClick={() => {
                  setReview(null)
                  setConfirmed(false)
                }}
              >
                Cancel
              </button>

              <button
                type="button"
                className={primaryClass}
                disabled={!confirmed || busy}
                onClick={() =>
                  void processReview()
                }
              >
                <Send size={17} />
                {config?.mode === 'simulation'
                  ? 'Confirm simulation'
                  : config?.mode === 'test'
                    ? 'Send test email'
                    : 'Send actual emails'} ({
                  review.candidates.length
                })
              </button>
            </footer>
          </div>
        </div>
      )}
    </div>
  )
}
