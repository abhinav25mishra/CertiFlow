import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import {
  Award,
  Users,
  FileBadge,
  Eye,
  Download,
  Archive,
  RefreshCw,
  RotateCcw,
  Search,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  LoaderCircle,
  ChevronLeft,
  ChevronRight,
  X,
  Play,
  Square,
} from 'lucide-react'

import { getEvents } from '../services/event.service'

import {
  inspectInterruptedCertificate,
  finalizeInterruptedCertificate,
  resetInterruptedCertificate,
} from '../services/certificate-recovery.service'

import {
  getCertificateCandidates,
  previewRecipientCertificate,
  generateCertificateBatch,
  regenerateCertificate,
} from '../services/generation.service'

import {
  downloadCertificate,
} from '../services/certificate.service'

import {
  calculateCertificateStatistics,
} from '../utils/template-matching'

import {
  downloadIndividualPdf,
  downloadCertificateZip,
} from '../utils/certificate-download'

import {
  renderPdfPreview,
} from '../utils/pdf-preview'

import {
  readSession,
  writeSession,
} from '../utils/session-storage'

import {
  CERTIFICATE_BATCH_SIZE,
} from '../types/certificate'

import type {
  CertificateBatchProgress,
  CertificateBatchResult,
  GeneratedCertificate,
} from '../types/certificate'

import type {
  CertificateCandidate,
} from '../utils/template-matching'

import type {
  CertificateEvent,
} from '../types/event'

const PAGE_SIZE = 25

const inputClass =
  'w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:opacity-50'

const primaryClass =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50'

const secondaryClass =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50'

const statusLabels: Record<string, string> = {
  ready: 'Ready',
  pending: 'Pending',
  generating: 'Generating',
  generated: 'Generated',
  failed: 'Failed',
  'missing-template': 'Missing template',
  'missing-category': 'Missing category',
}

const statusClasses: Record<string, string> = {
  ready: 'bg-indigo-100 text-indigo-700',
  pending: 'bg-slate-100 text-slate-700',
  generating: 'bg-blue-100 text-blue-700',
  generated: 'bg-emerald-100 text-emerald-700',
  failed: 'bg-red-100 text-red-700',
  'missing-template': 'bg-amber-100 text-amber-700',
  'missing-category': 'bg-amber-100 text-amber-700',
}

interface PreviewState {
  name: string
  category: string
  image: string
  saved: boolean
  recoveryAction?: () => Promise<void>
}

export default function CertificatesPage(
  { userId }: { userId: string }
) {
  const storageKey = `certificates-event:${userId}`

  const busyRef = useRef(false)

  const controllerRef =
    useRef<AbortController | null>(null)

  const [events, setEvents] =
    useState<CertificateEvent[]>([])

  const [eventId, setEventId] = useState('')

  const [candidates, setCandidates] =
    useState<CertificateCandidate[]>([])

  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [batchRunning, setBatchRunning] = useState(false)

  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [page, setPage] = useState(0)

  const [selectedIds, setSelectedIds] =
    useState<string[]>([])

  const [progress, setProgress] =
    useState<CertificateBatchProgress | null>(null)

  const [results, setResults] =
    useState<CertificateBatchResult[]>([])

  const [preview, setPreview] =
    useState<PreviewState | null>(null)

  const [downloadProgress, setDownloadProgress] =
    useState('')

  useEffect(() => {
    let active = true

    async function initialize() {
      try {
        const eventData = await getEvents()

        if (!active) return

        setEvents(eventData)

        const saved =
          readSession<string>(storageKey)

        if (
          saved &&
          eventData.some((event) => event.id === saved)
        ) {
          const data =
            await getCertificateCandidates(saved)

          if (!active) return

          setEventId(saved)
          setCandidates(data)
        }
      } catch {
        if (active) {
          setError(
            'Unable to load the certificate workspace.'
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
      controllerRef.current?.abort()
    }
  }, [storageKey])

  const statistics = useMemo(
    () => calculateCertificateStatistics(candidates),
    [candidates]
  )

  const selectedEvent = events.find(
    (event) => event.id === eventId
  )

  const archived =
    selectedEvent?.status === 'archived'

  const availableCategories = useMemo(() => {
    const map = new Map<string, string>()

    for (const candidate of candidates) {
      if (candidate.category) {
        map.set(
          candidate.category.id,
          candidate.category.name
        )
      }
    }

    return Array.from(map.entries())
  }, [candidates])

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()

    return candidates
      .filter((candidate) => {
        const matchesSearch =
          !query ||
          candidate.recipient.full_name
            .toLowerCase()
            .includes(query) ||
          candidate.recipient.email
            ?.toLowerCase()
            .includes(query) ||
          candidate.category?.name
            .toLowerCase()
            .includes(query)

        const matchesStatus =
          statusFilter === 'all' ||
          candidate.readiness === statusFilter

        const matchesCategory =
          !categoryFilter ||
          candidate.recipient.category_id ===
            categoryFilter

        return (
          matchesSearch &&
          matchesStatus &&
          matchesCategory
        )
      })
      .sort((a, b) =>
        a.recipient.full_name.localeCompare(
          b.recipient.full_name
        )
      )
  }, [
    candidates,
    search,
    statusFilter,
    categoryFilter,
  ])

  const pageCount = Math.max(
    1,
    Math.ceil(filtered.length / PAGE_SIZE)
  )

  const currentPage = Math.min(
    page,
    pageCount - 1
  )

  const visibleCandidates = filtered.slice(
    currentPage * PAGE_SIZE,
    (currentPage + 1) * PAGE_SIZE
  )

  const selectedSet = useMemo(
    () => new Set(selectedIds),
    [selectedIds]
  )

  const selectedCandidates = candidates.filter(
    (candidate) =>
      selectedSet.has(candidate.recipient.id)
  )

  const selectedReadyIds = selectedCandidates
    .filter((candidate) => candidate.canGenerate)
    .map((candidate) => candidate.recipient.id)

  const allReadyIds = candidates
    .filter((candidate) => candidate.canGenerate)
    .map((candidate) => candidate.recipient.id)

  const selectedGenerated = selectedCandidates
    .flatMap((candidate) =>
      candidate.certificate?.status === 'generated'
        ? [candidate.certificate]
        : []
    )

  const allGenerated = candidates.flatMap(
    (candidate) =>
      candidate.certificate?.status === 'generated'
        ? [candidate.certificate]
        : []
  )

  const allVisibleSelected =
    visibleCandidates.length > 0 &&
    visibleCandidates.every((candidate) =>
      selectedSet.has(candidate.recipient.id)
    )

  async function selectEvent(id: string) {
    if (busyRef.current || loading) return

    setEventId(id)
    setCandidates([])
    setSelectedIds([])
    setSearch('')
    setStatusFilter('all')
    setCategoryFilter('')
    setPage(0)
    setProgress(null)
    setResults([])
    setError('')
    setSuccess('')

    writeSession(storageKey, id)

    if (!id) return

    busyRef.current = true
    setBusy(true)

    try {
      const data =
        await getCertificateCandidates(id)

      setCandidates(data)
    } catch {
      setError(
        'Unable to load certificates for this event.'
      )
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  async function reloadCandidates() {
    if (!eventId) return

    const data =
      await getCertificateCandidates(eventId)

    setCandidates(data)

    const existingIds = new Set(
      data.map((candidate) => candidate.recipient.id)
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
      const eventData = await getEvents()

      setEvents(eventData)

      await reloadCandidates()

      setSuccess('Certificate workspace refreshed.')
    } catch {
      setError(
        'Unable to refresh the certificate workspace.'
      )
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
    const ids = visibleCandidates.map(
      (candidate) => candidate.recipient.id
    )

    setSelectedIds((previous) =>
      allVisibleSelected
        ? previous.filter(
            (id) => !ids.includes(id)
          )
        : Array.from(new Set([
            ...previous,
            ...ids,
          ]))
    )
  }

  async function openPreview(
    candidate: CertificateCandidate
  ) {
    if (busyRef.current) return

    busyRef.current = true
    setBusy(true)
    setError('')

    try {
      const saved =
        candidate.certificate?.status === 'generated'

      const blob =
        saved && candidate.certificate
          ? await downloadCertificate(
              candidate.certificate
            )
          : await previewRecipientCertificate(
              eventId,
              candidate.recipient.id
            )

      const canvas = await renderPdfPreview(blob)

      setPreview({
        name:
          saved && candidate.certificate
            ? candidate.certificate.recipient_name
            : candidate.recipient.full_name,

        category:
          saved && candidate.certificate
            ? candidate.certificate.category_name
            : candidate.category?.name || 'Unknown',

        image: canvas.toDataURL('image/png'),
        saved,
      })
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to preview certificate.'
      )
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  async function runGeneration(ids: string[]) {
    if (
      busyRef.current ||
      !eventId ||
      !ids.length ||
      archived
    ) return

    const confirmed = window.confirm(
      `Generate certificates for ${ids.length} recipient(s)?\n\n` +
      'Existing generated certificates will not be overwritten.'
    )

    if (!confirmed) return

    busyRef.current = true
    setBusy(true)
    setBatchRunning(true)
    setError('')
    setSuccess('')
    setResults([])

    const controller = new AbortController()

    controllerRef.current = controller

    const combinedResults: CertificateBatchResult[] = []

    const overall: CertificateBatchProgress = {
      total: ids.length,
      processed: 0,
      generated: 0,
      failed: 0,
      skipped: 0,
      currentRecipient: null,
    }

    setProgress({ ...overall })

    try {
      for (
        let offset = 0;
        offset < ids.length;
        offset += CERTIFICATE_BATCH_SIZE
      ) {
        if (controller.signal.aborted) break

        const batch = ids.slice(
          offset,
          offset + CERTIFICATE_BATCH_SIZE
        )

        const batchResults =
          await generateCertificateBatch(
            eventId,
            batch,
            (batchProgress) => {
              setProgress({
                total: ids.length,
                processed:
                  overall.processed +
                  batchProgress.processed,
                generated:
                  overall.generated +
                  batchProgress.generated,
                failed:
                  overall.failed +
                  batchProgress.failed,
                skipped:
                  overall.skipped +
                  batchProgress.skipped,
                currentRecipient:
                  batchProgress.currentRecipient,
              })
            },
            controller.signal
          )

        combinedResults.push(...batchResults)

        for (const result of batchResults) {
          overall.processed += 1
          overall[result.status] += 1
        }

        setResults([...combinedResults])
      }

      setProgress({
        ...overall,
        currentRecipient: null,
      })

      setSuccess(
        `${controller.signal.aborted
          ? 'Generation stopped.'
          : 'Generation completed.'} ` +
        `${overall.generated} generated, ` +
        `${overall.failed} failed, ` +
        `${overall.skipped} skipped.`
      )

      if (!controller.signal.aborted) {
        await reloadCandidates()
      } else {
        try {
          await reloadCandidates()
        } catch {
          // Refresh manually if the connection is unavailable.
        }
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Batch generation failed.'
      )
    } finally {
      controllerRef.current = null
      busyRef.current = false
      setBusy(false)
      setBatchRunning(false)
    }
  }

  async function recoverCertificate(
    certificate: GeneratedCertificate
  ) {
    if (busyRef.current) return

    const confirmed = window.confirm(
      'Recover this interrupted certificate?\\n\\n' +
      'Confirm that generation has stopped in all other browser tabs.'
    )

    if (!confirmed) return

    busyRef.current = true
    setBusy(true)
    setError('')
    setSuccess('')

    try {
      const inspection =
        await inspectInterruptedCertificate(
          certificate.id
        )

      if (inspection.blob) {
        const canvas = await renderPdfPreview(
          inspection.blob
        )

        setPreview({
          name: certificate.recipient_name,
          category: certificate.category_name,
          image: canvas.toDataURL('image/png'),
          saved: true,
          recoveryAction: async () => {
            if (busyRef.current) return

            busyRef.current = true
            setBusy(true)
            setError('')

            try {
              await finalizeInterruptedCertificate(
                inspection
              )

              setPreview(null)
              setSuccess('Certificate recovered successfully.')

              await reloadCandidates()
            } catch (err) {
              setPreview(null)

              setError(
                err instanceof Error
                  ? err.message
                  : 'Unable to recover certificate.'
              )
            } finally {
              busyRef.current = false
              setBusy(false)
            }
          },
        })
      } else {
        const retry = window.confirm(
          'No uploaded PDF was found.\\n\\n' +
          'Mark this interrupted certificate as failed so it can be retried?'
        )

        if (retry) {
          await resetInterruptedCertificate(
            certificate.id
          )

          setSuccess(
            'Interrupted certificate is ready for retry.'
          )

          await reloadCandidates()
        }
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to recover certificate.'
      )
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  async function regenerateOne(
    candidate: CertificateCandidate
  ) {
    if (
      busyRef.current ||
      archived ||
      !candidate.template
    ) return

    const confirmed = window.confirm(
      `Regenerate the certificate for ${candidate.recipient.full_name}?\\n\\n` +
      'The current recipient details and assigned template will be used. ' +
      'The existing PDF will be preserved until replacement succeeds.'
    )

    if (!confirmed) return

    busyRef.current = true
    setBusy(true)
    setError('')
    setSuccess('')

    try {
      await regenerateCertificate(
        eventId,
        candidate.recipient.id
      )

      setSuccess(
        'Certificate regenerated successfully.'
      )

      await reloadCandidates()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Certificate regeneration failed.'
      )
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  async function downloadOne(
    certificate: GeneratedCertificate
  ) {
    if (busyRef.current) return

    busyRef.current = true
    setBusy(true)
    setError('')

    try {
      await downloadIndividualPdf(certificate)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to download certificate.'
      )
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  async function downloadZip(
    certificates: GeneratedCertificate[]
  ) {
    if (busyRef.current || !certificates.length) {
      return
    }

    busyRef.current = true
    setBusy(true)
    setError('')

    const controller = new AbortController()

    controllerRef.current = controller

    try {
      await downloadCertificateZip(
        certificates,
        (processed, total) => {
          setDownloadProgress(
            `Preparing ZIP: ${processed}/${total} PDFs`
          )
        },
        controller.signal
      )

      setSuccess('ZIP download prepared successfully.')
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to create ZIP archive.'
      )
    } finally {
      controllerRef.current = null
      busyRef.current = false
      setBusy(false)
      setDownloadProgress('')
    }
  }

  const metrics = [
    {
      label: 'Total Recipients',
      value: statistics.totalRecipients,
      icon: Users,
      colour: 'text-indigo-600',
      background: 'bg-indigo-50',
    },
    {
      label: 'Ready to Generate',
      value: statistics.readyRecipients,
      icon: Award,
      colour: 'text-blue-600',
      background: 'bg-blue-50',
    },
    {
      label: 'Generated',
      value: statistics.generated,
      icon: CheckCircle2,
      colour: 'text-emerald-600',
      background: 'bg-emerald-50',
    },
    {
      label: 'Missing Templates',
      value: statistics.missingTemplates,
      icon: AlertTriangle,
      colour: 'text-amber-600',
      background: 'bg-amber-50',
    },
    {
      label: 'Generating',
      value: statistics.generating,
      icon: LoaderCircle,
      colour: 'text-indigo-600',
      background: 'bg-indigo-50',
    },
    {
      label: 'Failed',
      value: statistics.failed,
      icon: AlertCircle,
      colour: 'text-red-600',
      background: 'bg-red-50',
    },
  ]

  const currentRecipientName =
    candidates.find(
      (candidate) =>
        candidate.recipient.id ===
        progress?.currentRecipient
    )?.recipient.full_name

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-600">
            <Award size={14} />
            CERTIFICATE AUTOMATION
          </div>

          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Certificates
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Generate, preview and download personalized certificates.
          </p>
        </div>

        <button
          className={secondaryClass}
          disabled={busy || loading || !eventId}
          onClick={() => void refresh()}
        >
          <RefreshCw size={16} />
          Refresh
        </button>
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
          htmlFor="certificate-event"
          className="mb-2 block text-sm font-semibold text-slate-700"
        >
          Select Event
        </label>

        <select
          id="certificate-event"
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
        <div className="flex items-center justify-center gap-3 p-12 text-slate-500">
          <LoaderCircle size={22} className="animate-spin" />
          Loading certificate workspace...
        </div>
      ) : !eventId ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-14 text-center shadow-sm">
          <Award
            size={48}
            className="mx-auto mb-5 text-indigo-400"
          />

          <h2 className="text-lg font-bold text-slate-900">
            Select an event to begin
          </h2>

          <p className="mt-2 text-sm text-slate-500">
            Recipients and their assigned templates will appear here.
          </p>
        </section>
      ) : (
        <>
          {archived && (
            <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
              Archived events support viewing and downloading
              existing certificates only.
            </p>
          )}

          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            {metrics.map((metric) => (
              <section
                key={metric.label}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className={`mb-3 inline-flex rounded-xl p-2.5 ${metric.background} ${metric.colour}`}>
                  <metric.icon size={19} />
                </div>

                <p className={`text-3xl font-bold ${metric.colour}`}>
                  {metric.value}
                </p>

                <p className="mt-2 text-xs font-medium text-slate-500">
                  {metric.label}
                </p>
              </section>
            ))}
          </div>

          {statistics.missingTemplates > 0 && (
            <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
              <AlertTriangle size={19} className="shrink-0" />

              <span>
                {statistics.missingTemplates} recipients do not have
                a matching certificate template. Assign templates
                in Categories before generating.
              </span>
            </div>
          )}

          {statistics.generating > 0 && !batchRunning && (
            <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800">
              Some certificates are generating or were interrupted.
              Refresh after the operation finishes. Do not start
              another generation for these records.
            </div>
          )}

          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-bold text-slate-900">
              Generation & Downloads
            </h2>

            <div className="flex flex-wrap gap-3">
              <button
                className={primaryClass}
                disabled={
                  busy ||
                  archived ||
                  !allReadyIds.length
                }
                onClick={() =>
                  void runGeneration(allReadyIds)
                }
              >
                <Play size={16} />
                Generate All Ready ({allReadyIds.length})
              </button>

              <button
                className={secondaryClass}
                disabled={
                  busy ||
                  archived ||
                  !selectedReadyIds.length
                }
                onClick={() =>
                  void runGeneration(selectedReadyIds)
                }
              >
                <FileBadge size={17} />
                Generate Selected ({selectedReadyIds.length})
              </button>

              <button
                className={secondaryClass}
                disabled={
                  busy || !selectedGenerated.length
                }
                onClick={() =>
                  void downloadZip(selectedGenerated)
                }
              >
                <Archive size={17} />
                ZIP Selected ({selectedGenerated.length})
              </button>

              <button
                className={secondaryClass}
                disabled={busy || !allGenerated.length}
                onClick={() =>
                  void downloadZip(allGenerated)
                }
              >
                <Download size={17} />
                Download All ZIP
              </button>
            </div>

            <p className="text-xs text-slate-500">
              Generation skips existing certificates.
              ZIP downloads support up to 100 PDFs or
              50 MB per download.
            </p>
          </section>

          {progress && (
            <section className="space-y-4 rounded-2xl border border-indigo-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-bold text-slate-900">
                    Generation Progress
                  </h2>

                  <p className="mt-1 text-xs text-slate-500">
                    {progress.processed} of {progress.total} processed
                  </p>
                </div>

                {batchRunning && (
                  <button
                    className={secondaryClass}
                    onClick={() =>
                      controllerRef.current?.abort()
                    }
                  >
                    <Square size={15} />
                    Stop After Current
                  </button>
                )}
              </div>

              <div
                role="progressbar"
                aria-label="Certificate generation progress"
                aria-valuemin={0}
                aria-valuemax={progress.total}
                aria-valuenow={progress.processed}
                className="h-3 overflow-hidden rounded-full bg-slate-100"
              >
                <div
                  className="h-full rounded-full bg-indigo-600 transition-all"
                  style={{
                    width: `${progress.total
                      ? progress.processed /
                        progress.total * 100
                      : 0}%`,
                  }}
                />
              </div>

              {batchRunning && (
                <p className="flex items-center gap-2 text-sm text-indigo-600">
                  <LoaderCircle
                    size={16}
                    className="animate-spin"
                  />
                  {currentRecipientName
                    ? `Generating ${currentRecipientName}...`
                    : 'Preparing certificates...'}
                </p>
              )}

              <div className="flex flex-wrap gap-5 text-sm font-semibold">
                <span className="text-emerald-600">
                  {progress.generated} generated
                </span>

                <span className="text-red-600">
                  {progress.failed} failed
                </span>

                <span className="text-amber-600">
                  {progress.skipped} skipped
                </span>
              </div>

              {results.some(
                (result) => result.status === 'failed'
              ) && (
                <div className="max-h-52 space-y-2 overflow-y-auto rounded-xl bg-red-50 p-4">
                  {results
                    .filter(
                      (result) => result.status === 'failed'
                    )
                    .map((result) => (
                      <p
                        key={result.recipientId}
                        className="text-xs text-red-700"
                      >
                        <strong>{result.recipientName}</strong>
                        {': '}
                        {result.error}
                      </p>
                    ))}
                </div>
              )}
            </section>
          )}

          {downloadProgress && (
            <div
              role="status"
              className="flex items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-700"
            >
              <span className="flex items-center gap-3">
                <LoaderCircle
                  size={18}
                  className="animate-spin"
                />
                {downloadProgress}
              </span>

              <button
                className="font-semibold"
                onClick={() =>
                  controllerRef.current?.abort()
                }
              >
                Cancel
              </button>
            </div>
          )}

          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-bold text-slate-900">
              Recipient Certificates
            </h2>

            <div className="grid gap-3 lg:grid-cols-3">
              <div className="relative">
                <Search
                  size={17}
                  className="absolute left-3 top-3.5 text-slate-400"
                />

                <input
                  aria-label="Search certificate recipients"
                  className={`${inputClass} pl-10`}
                  placeholder="Search name or email..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value)
                    setPage(0)
                  }}
                />
              </div>

              <select
                aria-label="Filter certificate categories"
                className={inputClass}
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value)
                  setPage(0)
                }}
              >
                <option value="">All Categories</option>

                {availableCategories.map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter certificate statuses"
                className={inputClass}
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value)
                  setPage(0)
                }}
              >
                <option value="all">All Statuses</option>

                {Object.entries(statusLabels)
                  .map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
              <span className="text-slate-500">
                {filtered.length} matching recipients
              </span>

              <button
                className="font-medium text-indigo-600 hover:underline"
                onClick={() => {
                  setSearch('')
                  setStatusFilter('all')
                  setCategoryFilter('')
                  setPage(0)
                }}
              >
                Clear Filters
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-indigo-50 p-3 text-sm">
              <span className="font-semibold text-indigo-700">
                {selectedIds.length} selected
              </span>

              <div className="flex flex-wrap gap-4">
                <button
                  className="font-medium text-indigo-600 hover:underline"
                  disabled={busy || !filtered.length}
                  onClick={() =>
                    setSelectedIds((previous) =>
                      Array.from(new Set([
                        ...previous,
                        ...filtered.map(
                          (candidate) =>
                            candidate.recipient.id
                        ),
                      ]))
                    )
                  }
                >
                  Select All Matching
                </button>

                <button
                  className="font-medium text-indigo-600 hover:underline"
                  disabled={busy}
                  onClick={() => setSelectedIds([])}
                >
                  Clear Selection
                </button>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-3">
                      <input
                        type="checkbox"
                        aria-label="Select current page"
                        checked={allVisibleSelected}
                        disabled={
                          busy || !visibleCandidates.length
                        }
                        className="h-4 w-4 accent-indigo-600"
                        onChange={toggleVisible}
                      />
                    </th>

                    {[
                      'Recipient',
                      'Category',
                      'Template',
                      'Status',
                      'Actions',
                    ].map((label) => (
                      <th
                        key={label}
                        className="whitespace-nowrap px-4 py-3"
                      >
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {visibleCandidates.map((candidate) => {
                    const recipient = candidate.recipient
                    const certificate = candidate.certificate

                    const generated =
                      certificate?.status === 'generated'

                    const changed =
                      generated && certificate &&
                      (
                        certificate.recipient_name !==
                          recipient.full_name ||
                        certificate.category_id !==
                          recipient.category_id ||
                        certificate.template_id !==
                          candidate.template?.id
                      )

                    return (
                      <tr
                        key={recipient.id}
                        className={`border-t border-slate-100 ${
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
                          <p className="font-semibold text-slate-900">
                            {recipient.full_name}
                          </p>

                          {recipient.email && (
                            <p className="mt-1 text-xs text-slate-500">
                              {recipient.email}
                            </p>
                          )}

                          {changed && (
                            <p className="mt-1 text-xs text-amber-700">
                              Saved certificate uses earlier details.
                            </p>
                          )}
                        </td>

                        <td className="px-4 py-4 text-slate-600">
                          {candidate.category?.name || 'Unknown'}
                        </td>

                        <td className="px-4 py-4 text-slate-600">
                          {generated
                            ? certificate?.template_name
                            : candidate.template?.name || 'Not assigned'}
                        </td>

                        <td className="px-4 py-4">
                          <span
                            className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${
                              statusClasses[candidate.readiness]
                            }`}
                          >
                            {statusLabels[candidate.readiness]}
                          </span>

                          {generated && certificate && (
                            <p className="mt-2 text-xs text-slate-500">
                              Version {certificate.revision}
                            </p>
                          )}

                          {certificate?.error_message && (
                            <p className="mt-2 max-w-52 break-words text-xs text-red-600">
                              {certificate.error_message}
                            </p>
                          )}
                        </td>

                        <td className="px-4 py-4">
                          <div className="flex items-center gap-1">
                            <button
                              aria-label={`Preview ${recipient.full_name}`}
                              title="Preview certificate"
                              disabled={
                                busy ||
                                (!generated &&
                                  (!candidate.template ||
                                    archived))
                              }
                              className="rounded-lg p-2 text-slate-500 hover:bg-indigo-50 hover:text-indigo-600 disabled:opacity-30"
                              onClick={() =>
                                void openPreview(candidate)
                              }
                            >
                              <Eye size={18} />
                            </button>

                            <button
                              aria-label={`Generate ${recipient.full_name}`}
                              title="Generate certificate"
                              disabled={
                                busy ||
                                archived ||
                                !candidate.canGenerate
                              }
                              className="rounded-lg p-2 text-indigo-600 hover:bg-indigo-50 disabled:opacity-30"
                              onClick={() =>
                                void runGeneration([
                                  recipient.id,
                                ])
                              }
                            >
                              <Play size={18} />
                            </button>

                            {generated && (
                              <button
                                aria-label={`Regenerate ${recipient.full_name}`}
                                title="Regenerate certificate"
                                disabled={
                                  busy ||
                                  archived ||
                                  !candidate.template
                                }
                                className="rounded-lg p-2 text-violet-600 hover:bg-violet-50 disabled:opacity-30"
                                onClick={() =>
                                  void regenerateOne(candidate)
                                }
                              >
                                <RotateCcw size={18} />
                              </button>
                            )}

                            {certificate?.status === 'generating' && (
                              <button
                                aria-label={`Recover ${recipient.full_name}`}
                                title="Recover interrupted generation"
                                disabled={busy}
                                className="rounded-lg p-2 text-amber-600 hover:bg-amber-50 disabled:opacity-30"
                                onClick={() =>
                                  void recoverCertificate(certificate)
                                }
                              >
                                <RotateCcw size={18} />
                              </button>
                            )}

                            <button
                              aria-label={`Download ${recipient.full_name}`}
                              title="Download PDF"
                              disabled={busy || !generated}
                              className="rounded-lg p-2 text-emerald-600 hover:bg-emerald-50 disabled:opacity-30"
                              onClick={() => {
                                if (certificate) {
                                  void downloadOne(certificate)
                                }
                              }}
                            >
                              <Download size={18} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>

              {!visibleCandidates.length && (
                <div className="p-12 text-center text-sm text-slate-500">
                  {busy
                    ? 'Loading certificates...'
                    : 'No matching recipients found.'}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-slate-500">
                Page {currentPage + 1} of {pageCount}
              </span>

              <div className="flex gap-2">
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

      {preview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="certificate-preview-title"
            className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <header className="flex items-center justify-between gap-3 border-b border-slate-200 p-5">
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-indigo-50 p-3 text-indigo-600">
                  <FileBadge size={23} />
                </div>

                <div>
                  <h2
                    id="certificate-preview-title"
                    className="font-bold text-slate-900"
                  >
                    Certificate Preview
                  </h2>

                  <p className="text-xs text-slate-500">
                    {preview.name} · {preview.category}
                  </p>
                </div>
              </div>

              <button
                aria-label="Close certificate preview"
                className="rounded-lg p-2 hover:bg-slate-100"
                onClick={() => setPreview(null)}
              >
                <X size={22} />
              </button>
            </header>

            <div className="min-h-0 flex-1 overflow-auto bg-slate-100 p-4 sm:p-8">
              <img
                src={preview.image}
                alt={`Certificate preview for ${preview.name}`}
                className="mx-auto max-h-[68vh] max-w-full object-contain shadow-lg"
              />
            </div>

            <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 p-5">
              <span className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                preview.saved
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-indigo-100 text-indigo-700'
              }`}>
                {preview.recoveryAction
                  ? 'Recovered PDF — Awaiting Confirmation'
                  : preview.saved
                    ? 'Saved Certificate'
                    : 'Preview Only — Not Generated'}
              </span>

              <div className="flex flex-wrap gap-2">
                {preview.recoveryAction && (
                  <button
                    className={primaryClass}
                    disabled={busy}
                    onClick={() =>
                      void preview.recoveryAction?.()
                    }
                  >
                    <CheckCircle2 size={16} />
                    Confirm Recovery
                  </button>
                )}

                <button
                  className={secondaryClass}
                  disabled={busy}
                  onClick={() => setPreview(null)}
                >
                  Close Preview
                </button>
              </div>
            </footer>
          </section>
        </div>
      )}
    </div>
  )
}
