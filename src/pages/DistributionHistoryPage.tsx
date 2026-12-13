import {
  useEffect,
  useMemo,
  useState,
} from 'react'

import {
  Download,
  RefreshCw,
  LoaderCircle,
  AlertCircle,
  RotateCcw,
} from 'lucide-react'

import { getEvents } from '../services/event.service'

import {
  fetchDistributionHistory,
} from '../services/distribution-history.service'

import {
  DEFAULT_HISTORY_FILTERS,
} from '../types/distribution-history'

import type {
  DistributionHistoryFilters,
  DistributionHistoryRecord,
} from '../types/distribution-history'

import type {
  CertificateEvent,
} from '../types/event'

import {
  filterDistributionHistory,
  calculateDistributionStatistics,
  paginateDistributionHistory,
  validateHistoryDateRange,
} from '../features/history/distribution-history'

import {
  downloadDistributionReport,
} from '../utils/distribution-report'

import DistributionStatistics from '../components/history/DistributionStatistics'

import DistributionHistoryTable from '../components/history/DistributionHistoryTable'

import DistributionDetailModal from '../components/history/DistributionDetailModal'

const inputClass =
  'w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100'

const buttonClass =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50'

interface DataState {
  eventId: string
  version: number
  records: DistributionHistoryRecord[]
  error: string
}

export default function DistributionHistoryPage() {

  const [events, setEvents] =
    useState<CertificateEvent[]>([])

  const [filters, setFilters] =
    useState<DistributionHistoryFilters>({
      ...DEFAULT_HISTORY_FILTERS,
    })

  const [data, setData] =
    useState<DataState | null>(null)

  const [refreshVersion, setRefreshVersion] =
    useState(0)

  const [page, setPage] = useState(0)

  const [exportError, setExportError] =
    useState('')

  const [selectedRecord, setSelectedRecord] =
    useState<DistributionHistoryRecord | null>(null)

  const eventId = filters.eventId

  useEffect(() => {

    let active = true

    async function loadHistory() {

      try {

        const eventData = await getEvents()

        if (!active) return

        setEvents(eventData)

        const records =
          await fetchDistributionHistory(
            eventData,
            eventId
          )

        if (active) {

          setData({
            eventId,
            version: refreshVersion,
            records,
            error: '',
          })

        }

      } catch (error) {

        if (active) {

          setData({
            eventId,
            version: refreshVersion,
            records: [],
            error:
              error instanceof Error

                ? error.message

                : 'Unable to load distribution history.',
          })

        }
      }
    }

    void loadHistory()

    return () => {
      active = false
    }

  }, [eventId, refreshVersion])

  const currentData =
    data?.eventId === eventId &&
    data.version === refreshVersion

      ? data

      : null

  const loading = currentData === null

  const validDateRange =
    validateHistoryDateRange(
      filters.dateFrom,
      filters.dateTo
    )

  const filteredRecords = useMemo(() =>

    filterDistributionHistory(
      currentData?.records ?? [],
      filters
    ),

    [currentData, filters]
  )

  const statistics = useMemo(() =>

    calculateDistributionStatistics(
      filteredRecords
    ),

    [filteredRecords]
  )

  const pagination =
    paginateDistributionHistory(
      filteredRecords,
      page
    )

  function updateFilter<
    K extends keyof DistributionHistoryFilters
  >(
    key: K,
    value: DistributionHistoryFilters[K]
  ) {

    setFilters(previous => ({
      ...previous,
      [key]: value,
    }))

    setPage(0)
    setExportError('')
    setSelectedRecord(null)
  }

  function refreshHistory() {

    setPage(0)
    setExportError('')
    setSelectedRecord(null)

    setRefreshVersion(
      previous => previous + 1
    )
  }

  function resetFilters() {

    setFilters({
      ...DEFAULT_HISTORY_FILTERS,
    })

    setPage(0)
    setExportError('')
    setSelectedRecord(null)
  }

  function exportReport() {

    try {

      setExportError('')

      downloadDistributionReport(
        filteredRecords
      )

    } catch (error) {

      setExportError(
        error instanceof Error

          ? error.message

          : 'Unable to export report.'
      )

    }
  }

  return (

    <div className="space-y-6">

      <header className="flex flex-wrap items-center justify-between gap-4">

        <div>

          <h2 className="text-xl font-bold text-slate-900">
            Distribution history
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Review certificate email records and export reports.
          </p>

        </div>

        <div className="flex flex-wrap gap-2">

          <button
            type="button"
            onClick={refreshHistory}
            disabled={loading}
            className={buttonClass}
          >
            <RefreshCw
              size={16}
              className={loading ? 'animate-spin' : ''}
            />
            Refresh
          </button>

          <button
            type="button"
            onClick={exportReport}
            disabled={
              loading ||
              !!currentData?.error ||
              !validDateRange ||
              filteredRecords.length === 0
            }
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download size={16} />
            Export CSV
          </button>

        </div>

      </header>

      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">

        <div className="flex flex-wrap items-center justify-between gap-3">

          <h3 className="font-semibold">
            Search and filters
          </h3>

          <button
            type="button"
            onClick={resetFilters}
            className={buttonClass}
          >
            <RotateCcw size={15} />
            Reset filters
          </button>

        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">

          <label className="space-y-2 text-sm">

            <span className="font-medium">
              Search records
            </span>

            <input
              className={inputClass}
              type="search"
              placeholder="Name, email, subject or ID"
              value={filters.search}
              onChange={event =>
                updateFilter(
                  'search',
                  event.target.value
                )
              }
            />

          </label>

          <label className="space-y-2 text-sm">

            <span className="font-medium">
              Event
            </span>

            <select
              className={inputClass}
              value={filters.eventId}
              onChange={event =>
                updateFilter(
                  'eventId',
                  event.target.value
                )
              }
            >

              <option value="all">
                All events
              </option>

              {events.map(event => (

                <option
                  key={event.id}
                  value={event.id}
                >
                  {event.name}
                </option>

              ))}

            </select>

          </label>

          <label className="space-y-2 text-sm">

            <span className="font-medium">
              Delivery mode
            </span>

            <select
              className={inputClass}
              value={filters.mode}
              onChange={event =>
                updateFilter(
                  'mode',
                  event.target.value as
                    DistributionHistoryFilters['mode']
                )
              }
            >

              <option value="all">All modes</option>
              <option value="simulation">Simulation</option>
              <option value="test">Test</option>
              <option value="live">Live</option>

            </select>

          </label>

          <label className="space-y-2 text-sm">

            <span className="font-medium">
              Status
            </span>

            <select
              className={inputClass}
              value={filters.status}
              onChange={event =>
                updateFilter(
                  'status',
                  event.target.value as
                    DistributionHistoryFilters['status']
                )
              }
            >

              <option value="all">All statuses</option>
              <option value="accepted">Accepted / Simulated</option>
              <option value="failed">Failed</option>
              <option value="sending">Processing</option>
              <option value="unknown">Unknown</option>

            </select>

          </label>

          <label className="space-y-2 text-sm">

            <span className="font-medium">
              From date (IST)
            </span>

            <input
              type="date"
              className={inputClass}
              value={filters.dateFrom}
              onChange={event =>
                updateFilter(
                  'dateFrom',
                  event.target.value
                )
              }
            />

          </label>

          <label className="space-y-2 text-sm">

            <span className="font-medium">
              To date (IST)
            </span>

            <input
              type="date"
              className={inputClass}
              value={filters.dateTo}
              onChange={event =>
                updateFilter(
                  'dateTo',
                  event.target.value
                )
              }
            />

          </label>

          <label className="space-y-2 text-sm">

            <span className="font-medium">
              Sort order
            </span>

            <select
              className={inputClass}
              value={filters.sortOrder}
              onChange={event =>
                updateFilter(
                  'sortOrder',
                  event.target.value as
                    DistributionHistoryFilters['sortOrder']
                )
              }
            >

              <option value="newest">
                Newest first
              </option>

              <option value="oldest">
                Oldest first
              </option>

            </select>

          </label>

        </div>

      </section>

      {exportError && (

        <p
          role="alert"
          className="rounded-xl bg-red-50 p-4 text-sm text-red-700"
        >
          {exportError}
        </p>

      )}

      {loading ? (

        <div
          role="status"
          className="flex items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white p-12 text-slate-500"
        >

          <LoaderCircle
            size={22}
            className="animate-spin"
          />

          Loading distribution history...

        </div>

      ) : currentData.error ? (

        <div
          role="alert"
          className="flex gap-3 rounded-xl border border-red-200 bg-red-50 p-5 text-red-700"
        >

          <AlertCircle
            size={20}
            className="shrink-0"
          />

          {currentData.error}

        </div>

      ) : !validDateRange ? (

        <p
          role="alert"
          className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800"
        >

          Select a valid date range.
          The starting date cannot be after the ending date.

        </p>

      ) : (

        <>

          <DistributionStatistics
            statistics={statistics}
          />

          <DistributionHistoryTable
            records={pagination.records}
            page={pagination.page}
            pageSize={pagination.pageSize}
            totalRecords={pagination.totalRecords}
            totalPages={pagination.totalPages}
            onPageChange={setPage}
            onViewRecord={setSelectedRecord}
          />

        </>

      )}

      {selectedRecord && (

        <DistributionDetailModal
          record={selectedRecord}
          onClose={() => setSelectedRecord(null)}
        />

      )}

    </div>
  )
}
