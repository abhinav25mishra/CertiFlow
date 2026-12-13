import {
  useEffect,
  useMemo,
  useState,
} from 'react'

import {
  Download,
  RefreshCw,
  Search,
  LoaderCircle,
  AlertCircle,
  SlidersHorizontal,
} from 'lucide-react'

import { getEvents } from '../../services/event.service'

import {
  fetchDistributionHistory,
} from '../../services/distribution-history.service'

import {
  DEFAULT_HISTORY_FILTERS,
} from '../../types/distribution-history'

import type {
  DistributionHistoryFilters,
  DistributionHistoryRecord,
  HistoryModeFilter,
  HistoryStatusFilter,
  HistorySortOrder,
} from '../../types/distribution-history'

import type {
  CertificateEvent,
} from '../../types/event'

import {
  filterDistributionHistory,
  calculateDistributionStatistics,
  paginateDistributionHistory,
  validateHistoryDateRange,
} from '../../features/history/distribution-history'

import {
  downloadDistributionReport,
} from '../../utils/distribution-report'

import DistributionStatistics
  from './DistributionStatistics'

import DistributionHistoryTable
  from './DistributionHistoryTable'

import DistributionDetailsModal
  from './DistributionDetailsModal'

const inputClass =
  'w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100'

const buttonClass =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50'

interface RecordsProps {
  eventId: string
  events: CertificateEvent[]
  filters: DistributionHistoryFilters
  filterVersion: number
}

function HistoryRecords({
  eventId,
  events,
  filters,
  filterVersion,
}: RecordsProps) {

  const [records, setRecords] =
    useState<DistributionHistoryRecord[]>([])

  const [loading, setLoading] =
    useState(true)

  const [error, setError] =
    useState('')

  const [exportError, setExportError] =
    useState('')

  const [pageState, setPageState] =
    useState({
      page: 0,
      version: filterVersion,
    })

  const [selectedRecord, setSelectedRecord] =
    useState<DistributionHistoryRecord | null>(null)

  useEffect(() => {

    let active = true

    async function loadRecords() {

      try {

        const data =
          await fetchDistributionHistory(
            events,
            eventId
          )

        if (active) {
          setRecords(data)
          setError('')
        }

      } catch (err) {

        if (active) {

          setError(
            err instanceof Error
              ? err.message
              : 'Unable to load history.'
          )
        }

      } finally {

        if (active) {
          setLoading(false)
        }
      }
    }

    void loadRecords()

    return () => {
      active = false
    }

  }, [events, eventId])

  const filtered = useMemo(

    () => filterDistributionHistory(
      records,
      filters
    ),

    [records, filters]
  )

  const statistics = useMemo(

    () => calculateDistributionStatistics(
      filtered
    ),

    [filtered]
  )

  const currentPage =
    pageState.version === filterVersion
      ? pageState.page
      : 0

  const pagination = useMemo(

    () => paginateDistributionHistory(
      filtered,
      currentPage
    ),

    [filtered, currentPage]
  )

  const validDates =
    validateHistoryDateRange(
      filters.dateFrom,
      filters.dateTo
    )

  function exportReport() {

    try {

      setExportError('')

      downloadDistributionReport(
        filtered
      )

    } catch (err) {

      setExportError(
        err instanceof Error
          ? err.message
          : 'Unable to export report.'
      )
    }
  }

  if (loading) {

    return (

      <div
        role="status"
        className="flex items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white p-12 text-sm text-slate-500"
      >

        <LoaderCircle
          size={21}
          className="animate-spin text-indigo-600"
        />

        Loading distribution history...

      </div>

    )
  }

  if (error) {

    return (

      <div
        role="alert"
        className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700"
      >

        <AlertCircle size={20} />

        <div>

          <p className="font-semibold">
            Unable to retrieve history
          </p>

          <p className="mt-1">

            {error}

          </p>

          <p className="mt-2">
            Change the event or use Refresh.
          </p>

        </div>

      </div>

    )
  }

  if (!validDates) {

    return (

      <div
        role="alert"
        className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800"
      >

        Enter a valid date range.
        The starting date cannot be after the ending date.

      </div>

    )
  }

  return (

    <div className="space-y-5">

      <DistributionStatistics
        statistics={statistics}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">

        <p className="text-sm text-slate-500">

          {filtered.length} of {records.length}
          {' '}loaded records match the filters

        </p>

        <button
          type="button"
          onClick={exportReport}
          disabled={filtered.length === 0}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
        >

          <Download size={17} />

          Export filtered CSV

        </button>

      </div>

      {exportError && (

        <p
          role="alert"
          className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
        >

          {exportError}

        </p>

      )}

      <DistributionHistoryTable

        records={pagination.records}
        page={pagination.page}
        pageSize={pagination.pageSize}
        totalRecords={pagination.totalRecords}
        totalPages={pagination.totalPages}

        onPageChange={page => {

          setPageState({
            page,
            version: filterVersion,
          })

        }}

        onViewRecord={setSelectedRecord}

      />

      {selectedRecord && (

        <DistributionDetailsModal

          record={selectedRecord}

          onClose={() => {
            setSelectedRecord(null)
          }}

        />

      )}

    </div>
  )
}

export default function DistributionHistory() {

  const [events, setEvents] =
    useState<CertificateEvent[]>([])

  const [eventsLoading, setEventsLoading] =
    useState(true)

  const [eventsError, setEventsError] =
    useState('')

  const [filters, setFilters] =
    useState<DistributionHistoryFilters>(
      DEFAULT_HISTORY_FILTERS
    )

  const [filterVersion, setFilterVersion] =
    useState(0)

  const [refreshVersion, setRefreshVersion] =
    useState(0)

  useEffect(() => {

    let active = true

    async function loadEvents() {

      try {

        const data = await getEvents()

        if (active) {

          setEvents(data)
          setEventsError('')

        }

      } catch (err) {

        if (active) {

          setEventsError(
            err instanceof Error
              ? err.message
              : 'Unable to load events.'
          )
        }

      } finally {

        if (active) {
          setEventsLoading(false)
        }

      }
    }

    void loadEvents()

    return () => {
      active = false
    }

  }, [refreshVersion])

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

    setFilterVersion(
      version => version + 1
    )
  }

  function resetFilters() {

    setFilters(DEFAULT_HISTORY_FILTERS)

    setFilterVersion(
      version => version + 1
    )
  }

  function refreshHistory() {

    setEventsLoading(true)
    setEventsError('')

    setRefreshVersion(
      version => version + 1
    )

  }

  const selectedEventAvailable =
    filters.eventId === 'all' ||
    events.some(
      event => event.id === filters.eventId
    )

  const effectiveFilters =
    selectedEventAvailable
      ? filters
      : { ...filters, eventId: 'all' }

  return (

    <div className="space-y-6">

      <header className="flex flex-wrap items-center justify-between gap-4">

        <div>

          <h2 className="text-2xl font-bold tracking-tight text-slate-900">

            Distribution history

          </h2>

          <p className="mt-1 text-sm text-slate-500">

            Review certificate distribution records,
            email outcomes and reports.

          </p>

        </div>

        <button
          type="button"
          className={buttonClass}
          disabled={eventsLoading}
          onClick={refreshHistory}
        >

          <RefreshCw
            size={17}
            className={
              eventsLoading
                ? 'animate-spin'
                : ''
            }
          />

          Refresh

        </button>

      </header>

      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">

        <div className="flex items-center justify-between gap-3">

          <div className="flex items-center gap-2 font-semibold text-slate-800">

            <SlidersHorizontal size={18} />

            Search and filters

          </div>

          <button
            type="button"
            onClick={resetFilters}
            className="text-sm font-medium text-indigo-600 hover:text-indigo-800"
          >

            Reset filters

          </button>

        </div>

        <label className="block">

          <span className="mb-1.5 block text-sm text-slate-600">

            Search records

          </span>

          <div className="relative">

            <Search
              size={18}
              className="absolute left-3 top-3 text-slate-400"
            />

            <input
              type="search"
              value={filters.search}
              onChange={event =>
                updateFilter(
                  'search',
                  event.target.value
                )
              }
              className={`${inputClass} pl-10`}
              placeholder="Name, email, event, subject or record ID"
            />

          </div>

        </label>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">

          <label className="block">

            <span className="mb-1.5 block text-sm text-slate-600">
              Event
            </span>

            <select
              className={inputClass}
              value={effectiveFilters.eventId}
              disabled={eventsLoading}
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

          <label className="block">

            <span className="mb-1.5 block text-sm text-slate-600">
              Delivery mode
            </span>

            <select
              className={inputClass}
              value={filters.mode}
              onChange={event =>
                updateFilter(
                  'mode',
                  event.target.value as HistoryModeFilter
                )
              }
            >

              <option value="all">All modes</option>
              <option value="simulation">Simulation</option>
              <option value="test">Test</option>
              <option value="live">Live</option>

            </select>

          </label>

          <label className="block">

            <span className="mb-1.5 block text-sm text-slate-600">
              Status
            </span>

            <select
              className={inputClass}
              value={filters.status}
              onChange={event =>
                updateFilter(
                  'status',
                  event.target.value as HistoryStatusFilter
                )
              }
            >

              <option value="all">All statuses</option>
              <option value="accepted">Accepted / Simulated</option>
              <option value="failed">Failed</option>
              <option value="sending">Processing</option>
              <option value="unknown">Unknown outcome</option>

            </select>

          </label>

          <label className="block">

            <span className="mb-1.5 block text-sm text-slate-600">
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

          <label className="block">

            <span className="mb-1.5 block text-sm text-slate-600">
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

          <label className="block">

            <span className="mb-1.5 block text-sm text-slate-600">
              Sort order
            </span>

            <select
              className={inputClass}
              value={filters.sortOrder}
              onChange={event =>
                updateFilter(
                  'sortOrder',
                  event.target.value as HistorySortOrder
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

      {eventsLoading ? (

        <div
          role="status"
          className="flex justify-center gap-3 rounded-xl border border-slate-200 bg-white p-10 text-sm text-slate-500"
        >

          <LoaderCircle
            size={20}
            className="animate-spin"
          />

          Loading events...

        </div>

      ) : eventsError ? (

        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >

          {eventsError}

        </p>

      ) : (

        <HistoryRecords

          key={`${effectiveFilters.eventId}:${refreshVersion}`}

          eventId={effectiveFilters.eventId}
          events={events}
          filters={effectiveFilters}
          filterVersion={filterVersion}

        />

      )}

    </div>
  )
}
