import {
  Mail,
  CheckCircle2,
  FlaskConical,
  Send,
  AlertCircle,
  Clock3,
  RefreshCw,
  Info,
} from 'lucide-react'

import type {
  DistributionHistoryStatistics,
} from '../../types/distribution-history'

interface Props {
  statistics: DistributionHistoryStatistics
}

export default function DistributionStatistics({
  statistics,
}: Props) {

  const metrics = [
    {
      label: 'Total distributions',
      value: statistics.totalRecords,
      icon: Mail,
      color: 'text-indigo-600',
      background: 'bg-indigo-50',
    },
    {
      label: 'Successful simulations',
      value: statistics.successfulSimulations,
      icon: CheckCircle2,
      color: 'text-emerald-600',
      background: 'bg-emerald-50',
    },
    {
      label: 'Test accepted',
      value: statistics.testAccepted,
      icon: FlaskConical,
      color: 'text-violet-600',
      background: 'bg-violet-50',
    },
    {
      label: 'Live accepted',
      value: statistics.liveAccepted,
      icon: Send,
      color: 'text-blue-600',
      background: 'bg-blue-50',
    },
    {
      label: 'Failed records',
      value: statistics.failed,
      icon: AlertCircle,
      color: 'text-red-600',
      background: 'bg-red-50',
    },
    {
      label: 'Processing records',
      value: statistics.processing,
      icon: Clock3,
      color: 'text-amber-600',
      background: 'bg-amber-50',
    },
    {
      label: 'Unknown outcomes',
      value: statistics.unknown,
      icon: Info,
      color: 'text-slate-600',
      background: 'bg-slate-100',
    },
    {
      label: 'Total attempts',
      value: statistics.totalAttempts,
      icon: RefreshCw,
      color: 'text-cyan-600',
      background: 'bg-cyan-50',
    },
  ]

  const outcomes = [
    {
      label: 'Simulated',
      value: statistics.successfulSimulations,
      color: 'bg-emerald-500',
    },
    {
      label: 'Test accepted',
      value: statistics.testAccepted,
      color: 'bg-violet-500',
    },
    {
      label: 'Live accepted',
      value: statistics.liveAccepted,
      color: 'bg-blue-500',
    },
    {
      label: 'Failed',
      value: statistics.failed,
      color: 'bg-red-500',
    },
    {
      label: 'Processing',
      value: statistics.processing,
      color: 'bg-amber-500',
    },
    {
      label: 'Unknown',
      value: statistics.unknown,
      color: 'bg-slate-500',
    },
  ]

  const formatNumber = (value: number) =>
    new Intl.NumberFormat('en-IN').format(value)

  return (
    <section className="space-y-5">

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

        {metrics.map(metric => (

          <div
            key={metric.label}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >

            <div className="flex items-center justify-between gap-3">

              <p className="text-sm text-slate-500">
                {metric.label}
              </p>

              <div
                className={`rounded-xl p-2.5 ${metric.background} ${metric.color}`}
              >
                <metric.icon size={19} />
              </div>

            </div>

            <p className="mt-4 text-3xl font-bold tracking-tight text-slate-900">
              {formatNumber(metric.value)}
            </p>

          </div>

        ))}

      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">

        <h3 className="font-semibold text-slate-900">
          Distribution outcomes
        </h3>

        <p className="mt-1 text-sm text-slate-500">
          Status breakdown for the current filtered records.
        </p>

        <div className="mt-5 space-y-4">

          {outcomes.map(outcome => {

            const percentage =
              statistics.totalRecords > 0

                ? outcome.value /
                  statistics.totalRecords * 100

                : 0

            return (

              <div key={outcome.label}>

                <div className="mb-1.5 flex justify-between gap-3 text-sm">

                  <span className="text-slate-600">
                    {outcome.label}
                  </span>

                  <span className="font-medium text-slate-800">
                    {formatNumber(outcome.value)}
                    {' '}
                    ({percentage.toFixed(1)}%)
                  </span>

                </div>

                <div className="h-2 overflow-hidden rounded-full bg-slate-100">

                  <div
                    className={`h-full rounded-full transition-all ${outcome.color}`}
                    style={{
                      width: `${percentage}%`,
                    }}
                  />

                </div>

              </div>
            )
          })}

        </div>

        <p className="mt-5 text-xs leading-relaxed text-slate-500">

          Simulations do not send emails.
          Provider acceptance does not guarantee
          delivery to a recipient's inbox.

        </p>

      </div>

    </section>
  )
}
