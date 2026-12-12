import {
  useEffect,
  useState,
} from 'react'

import {
  CalendarDays,
  Users,
  LayoutTemplate,
  Link2,
  FileSpreadsheet,
  FileBadge,
  Send,
  ArrowUpRight,
  ArrowRight,
  RefreshCw,
  LoaderCircle,
  AlertCircle,
  CheckCircle2,
  FolderOpen,
  Clock3,
  History,
  ShieldCheck,
} from 'lucide-react'

import {
  getDashboardStatistics,
} from '../../services/dashboard.service'

import type {
  DashboardStatistics,
} from '../../services/dashboard.service'

interface Props {
  onNavigate: (page: string) => void
}

const statusClasses: Record<string, string> = {
  draft: 'bg-slate-100 text-slate-600',
  active: 'bg-emerald-50 text-emerald-700',
  completed: 'bg-indigo-50 text-indigo-700',
  archived: 'bg-amber-50 text-amber-700',
}

function formatNumber(value: number) {
  return new Intl.NumberFormat('en-IN')
    .format(value)
}

function formatDate(value: string | null) {
  if (!value) return 'Date not specified'

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return 'Date not specified'
  }

  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  })
}

export default function DashboardOverview({
  onNavigate,
}: Props) {
  const [statistics, setStatistics] =
    useState<DashboardStatistics | null>(null)

  const [loading, setLoading] =
    useState(true)

  const [error, setError] =
    useState('')

  const [refreshVersion, setRefreshVersion] =
    useState(0)

  useEffect(() => {
    let cancelled = false

    async function loadStatistics() {
      try {
        const data =
          await getDashboardStatistics()

        if (!cancelled) {
          setStatistics(data)
          setError('')
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to load dashboard statistics.'
          )
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    void loadStatistics()

    return () => {
      cancelled = true
    }
  }, [refreshVersion])

  function refreshDashboard() {
    if (loading) return

    setLoading(true)
    setError('')
    setRefreshVersion(previous => previous + 1)
  }

  const metrics = [
    {
      label: 'Total events',
      value: statistics?.totalEvents,
      icon: CalendarDays,
      background: 'bg-indigo-50',
      color: 'text-indigo-600',
      page: 'Events',
    },
    {
      label: 'Total categories',
      value: statistics?.totalCategories,
      icon: Users,
      background: 'bg-blue-50',
      color: 'text-blue-600',
      page: 'Categories',
    },
    {
      label: 'Certificate templates',
      value: statistics?.totalTemplates,
      icon: LayoutTemplate,
      background: 'bg-violet-50',
      color: 'text-violet-600',
      page: 'Templates',
    },
    {
      label: 'Assigned categories',
      value: statistics?.assignedCategories,
      icon: Link2,
      background: 'bg-emerald-50',
      color: 'text-emerald-600',
      page: 'Categories',
    },
    {
      label: 'Total recipients',
      value: statistics?.totalRecipients,
      icon: Users,
      background: 'bg-amber-50',
      color: 'text-amber-600',
      page: 'Recipients',
    },
    {
      label: 'Certificates generated',
      value: statistics?.totalGeneratedCertificates,
      icon: FileBadge,
      background: 'bg-emerald-50',
      color: 'text-emerald-600',
      page: 'Certificates',
    },
  ]

  const quickActions = [
    {
      label: 'Manage events',
      description: 'Create and organize events',
      icon: CalendarDays,
      page: 'Events',
    },
    {
      label: 'Manage categories',
      description: 'Configure recipient categories',
      icon: Users,
      page: 'Categories',
    },
    {
      label: 'Certificate templates',
      description: 'Upload and personalize designs',
      icon: LayoutTemplate,
      page: 'Templates',
    },
    {
      label: 'Import Excel',
      description: 'Bulk recipient import',
      icon: FileSpreadsheet,
      page: 'Import Excel',
      upcoming: false,
    },
    {
      label: 'Manage recipients',
      description: 'Search, add and edit recipients',
      icon: Users,
      page: 'Recipients',
      upcoming: false,
    },
    {
      label: 'Import history',
      description: 'Review previous spreadsheet imports',
      icon: History,
      page: 'History',
      upcoming: false,
    },
    {
      label: 'Generate certificates',
      description: 'Generate and download personalized PDFs',
      icon: FileBadge,
      page: 'Certificates',
      upcoming: false,
    },
  ]

  return (
    <div className="space-y-7">

      <div className="flex flex-wrap items-start justify-between gap-4">

        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Welcome back, Admin
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Here is what is happening in your
            certificate workspace.
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={refreshDashboard}
          className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 shadow-sm transition hover:border-indigo-300 hover:text-indigo-600 disabled:opacity-50"
        >
          <RefreshCw
            size={16}
            className={loading ? 'animate-spin' : ''}
          />

          {loading ? 'Refreshing...' : 'Refresh'}
        </button>

      </div>

      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-700 via-indigo-600 to-violet-600 p-7 text-white shadow-sm sm:p-9">

        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -top-24 h-80 w-80 rounded-full border-[45px] border-white/5"
        />

        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 right-12 h-64 w-64 rounded-full border-[35px] border-white/5"
        />

        <div className="relative">

          <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-indigo-100">

            <ShieldCheck size={15} />

            SECURE ADMINISTRATIVE WORKSPACE

          </div>

          <h2 className="max-w-xl text-2xl font-bold tracking-tight sm:text-3xl">
            Manage certificates effortlessly.
          </h2>

          <p className="mt-3 max-w-xl text-sm leading-relaxed text-indigo-100">
            Create events, organize recipient categories,
            personalize certificate templates and prepare
            everything for automated distribution.
          </p>

          <button
            type="button"
            onClick={() => onNavigate('Events')}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-50"
          >
            Manage Events
            <ArrowRight size={16} />
          </button>

        </div>

      </section>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          <AlertCircle size={21} />

          <div className="flex-1">
            <p className="font-semibold">
              Dashboard could not be refreshed
            </p>

            <p className="mt-1 text-xs">
              {error}

              {statistics &&
                ' Showing the last successfully loaded data.'}
            </p>
          </div>

          <button
            type="button"
            onClick={refreshDashboard}
            disabled={loading}
            className="rounded-lg bg-red-100 px-3 py-2 text-xs font-semibold"
          >
            Try again
          </button>
        </div>
      )}

      <section>

        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">

          <h2 className="text-lg font-semibold">
            Workspace overview
          </h2>

          {statistics && (
            <span className="flex items-center gap-1.5 text-xs text-slate-500">
              <Clock3 size={13} />

              Last updated: {
                new Date(
                  statistics.lastUpdated
                ).toLocaleTimeString('en-IN', {
                  hour: '2-digit',
                  minute: '2-digit',
                  timeZone: 'Asia/Kolkata',
                })
              }
            </span>
          )}

        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">

          {metrics.map(metric => (
            <button
              type="button"
              key={metric.label}
              onClick={() => onNavigate(metric.page)}
              className="group rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:border-indigo-200 hover:shadow-md"
            >

              <div className="mb-5 flex items-center justify-between">

                <div
                  className={`rounded-xl p-3 ${metric.background} ${metric.color}`}
                >
                  <metric.icon size={22} />
                </div>

                <ArrowUpRight
                  size={17}
                  className="text-slate-300 transition group-hover:text-indigo-600"
                />

              </div>

              <p className="text-sm font-medium text-slate-500">
                {metric.label}
              </p>

              {loading && !statistics ? (
                <div className="mt-3 h-9 w-20 animate-pulse rounded-lg bg-slate-200" />
              ) : (
                <p className="mt-2 text-3xl font-bold tracking-tight">
                  {metric.value !== undefined
                    ? formatNumber(metric.value)
                    : '—'}
                </p>
              )}

              <div className="mt-4 flex items-center gap-1.5 text-xs text-slate-400">

                {statistics && !error && !loading ? (
                  <>
                    <CheckCircle2
                      size={13}
                      className="text-emerald-500"
                    />
                    Database connected
                  </>
                ) : (
                  loading
                    ? 'Retrieving data'
                    : 'Data unavailable or outdated'
                )}

              </div>

            </button>
          ))}

        </div>

      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">

        <div className="flex flex-wrap items-center justify-between gap-3">

          <div>
            <h2 className="text-lg font-semibold">
              Template assignment coverage
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              Categories with certificate templates assigned
            </p>
          </div>

          <div className="rounded-xl bg-indigo-50 px-4 py-3 text-xl font-bold text-indigo-600">

            {statistics
              ? `${statistics.assignmentCoverage}%`
              : '—'}

          </div>

        </div>

        <div
          role="progressbar"
          aria-label="Template assignment coverage"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={
            statistics?.assignmentCoverage
          }
          className="mt-6 h-3 overflow-hidden rounded-full bg-slate-100"
        >

          <div
            className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-violet-500 transition-all duration-500"
            style={{
              width: `${statistics?.assignmentCoverage ?? 0}%`,
            }}
          />

        </div>

        <div className="mt-4 flex flex-wrap justify-between gap-3 text-sm">

          <span className="flex items-center gap-2 text-emerald-700">

            <span className="h-2 w-2 rounded-full bg-emerald-500" />

            {statistics?.assignedCategories ?? '—'} assigned

          </span>

          <span className="flex items-center gap-2 text-amber-700">

            <span className="h-2 w-2 rounded-full bg-amber-500" />

            {statistics?.unassignedCategories ?? '—'} unassigned

          </span>

        </div>

        <div className="mt-5 border-t border-slate-100 pt-4">

          <button
            type="button"
            onClick={() => onNavigate('Categories')}
            className="flex items-center gap-2 text-sm font-semibold text-indigo-600 hover:text-indigo-500"
          >
            Manage template assignments
            <ArrowRight size={16} />
          </button>

        </div>

      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">

        <h2 className="text-lg font-semibold">
          Quick actions
        </h2>

        <p className="mt-1 text-sm text-slate-500">
          Access your most important tools.
        </p>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">

          {quickActions.map(action => (
            <button
              type="button"
              key={action.label}
              disabled={action.upcoming}
              onClick={() => onNavigate(action.page)}
              className="group rounded-xl border border-slate-200 p-4 text-left transition hover:border-indigo-300 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-60"
            >

              <div className="mb-3 flex items-center justify-between">

                <action.icon
                  size={22}
                  className="text-indigo-600"
                />

                {action.upcoming
                  ? (
                    <span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] text-slate-500">
                      Upcoming
                    </span>
                  )
                  : (
                    <ArrowUpRight
                      size={16}
                      className="text-slate-400"
                    />
                  )}

              </div>

              <p className="text-sm font-semibold">
                {action.label}
              </p>

              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                {action.description}
              </p>

            </button>
          ))}

        </div>

      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">

        <div className="flex flex-wrap items-center justify-between gap-3">

          <div>
            <h2 className="text-lg font-semibold">
              Recent events
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              Your five most recently created events
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('Events')}
            className="flex items-center gap-2 text-sm font-semibold text-indigo-600"
          >
            View all
            <ArrowRight size={15} />
          </button>

        </div>

        <div className="mt-5">

          {loading && !statistics ? (

            <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500">

              <LoaderCircle
                size={20}
                className="animate-spin text-indigo-600"
              />

              Loading recent events...

            </div>

          ) : !statistics ? (

            <div className="py-10 text-center text-sm text-slate-500">
              Event information is unavailable.
            </div>

          ) : statistics.recentEvents.length === 0 ? (

            <div className="flex flex-col items-center py-10 text-slate-400">

              <FolderOpen size={40} />

              <p className="mt-3 text-sm">
                No events created yet.
              </p>

              <button
                type="button"
                onClick={() => onNavigate('Events')}
                className="mt-4 text-sm font-semibold text-indigo-600"
              >
                Create your first event
              </button>

            </div>

          ) : (

            <div className="divide-y divide-slate-100">

              {statistics.recentEvents.map(event => (

                <div
                  key={event.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-4"
                >

                  <div className="flex min-w-0 items-center gap-3">

                    <div className="shrink-0 rounded-xl bg-indigo-50 p-3 text-indigo-600">
                      <CalendarDays size={21} />
                    </div>

                    <div className="min-w-0">

                      <p className="truncate text-sm font-semibold">
                        {event.name}
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        {formatDate(event.event_date)}
                        {event.venue
                          ? ` · ${event.venue}`
                          : ''}
                      </p>

                    </div>

                  </div>

                  <span
                    className={`rounded-full px-3 py-1.5 text-xs font-medium capitalize ${
                      statusClasses[event.status] ??
                      'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {event.status}
                  </span>

                </div>

              ))}

            </div>

          )}

        </div>

      </section>

      <section>

        <div className="mb-4 flex items-center justify-between">

          <h2 className="text-lg font-semibold">
            Certificate operations
          </h2>

          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-500">
            Upcoming modules
          </span>

        </div>

        <div className="grid gap-4 sm:grid-cols-2">

          {[
            {
              label: 'Certificates sent',
              icon: Send,
              description: 'Certificate distribution',
            },
          ].map(item => (

            <div
              key={item.label}
              className="rounded-2xl border border-dashed border-slate-300 bg-white/60 p-5"
            >

              <div className="flex items-center justify-between">

                <p className="text-sm text-slate-500">
                  {item.label}
                </p>

                <item.icon
                  size={20}
                  className="text-slate-400"
                />

              </div>

              <p className="mt-4 text-2xl font-bold text-slate-400">
                —
              </p>

              <p className="mt-2 text-xs text-slate-400">
                {item.description}
              </p>

            </div>

          ))}

        </div>

      </section>

    </div>
  )
}
