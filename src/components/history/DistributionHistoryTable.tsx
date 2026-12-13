import {
  Eye,
  Inbox,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'

import type {
  DistributionHistoryRecord,
} from '../../types/distribution-history'

import {
  formatHistoryTimestamp,
} from '../../features/history/distribution-history'

import {
  DistributionStatusBadge,
  DeliveryModeBadge,
} from './DistributionStatusBadge'

interface Props {

  records: DistributionHistoryRecord[]

  page: number
  pageSize: number
  totalRecords: number
  totalPages: number

  onPageChange: (page: number) => void

  onViewRecord: (
    record: DistributionHistoryRecord
  ) => void
}

export default function DistributionHistoryTable({
  records,
  page,
  pageSize,
  totalRecords,
  totalPages,
  onPageChange,
  onViewRecord,
}: Props) {

  const start =
    totalRecords === 0
      ? 0
      : page * pageSize + 1

  const end = Math.min(
    (page + 1) * pageSize,
    totalRecords
  )

  const buttonClass =
    'inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40'

  if (totalRecords === 0) {

    return (

      <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">

        <Inbox
          size={40}
          className="mx-auto text-slate-300"
        />

        <h3 className="mt-4 font-semibold text-slate-800">
          No distribution records found
        </h3>

        <p className="mt-2 text-sm text-slate-500">
          Try changing the selected filters.
        </p>

      </div>
    )
  }

  return (

    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">

      <div className="border-b border-slate-200 px-5 py-4">

        <h3 className="font-semibold text-slate-900">
          Distribution records
        </h3>

        <p className="mt-1 text-sm text-slate-500">
          {totalRecords} matching records
        </p>

      </div>

      <div className="overflow-x-auto">

        <table className="w-full min-w-[1000px] text-left text-sm">

          <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">

            <tr>

              {[
                'Recipient',
                'Event',
                'Mode',
                'Status',
                'Revision',
                'Attempts',
                'Created at (IST)',
                'Details',
              ].map(label => (

                <th
                  scope="col"
                  key={label}
                  className="px-4 py-3 font-medium"
                >
                  {label}
                </th>

              ))}

            </tr>

          </thead>

          <tbody className="divide-y divide-slate-100">

            {records.map(record => (

              <tr
                key={record.id}
                className="transition hover:bg-slate-50"
              >

                <td className="px-4 py-4">

                  <p className="max-w-56 break-words font-medium text-slate-900">
                    {record.recipient_name}
                  </p>

                  <p className="mt-1 max-w-56 break-all text-xs text-slate-500">
                    {record.recipient_email}
                  </p>

                </td>

                <td className="px-4 py-4 text-slate-700">

                  <div className="max-w-48 break-words">
                    {record.eventName}
                  </div>

                </td>

                <td className="px-4 py-4">

                  <DeliveryModeBadge
                    record={record}
                  />

                </td>

                <td className="px-4 py-4">

                  <DistributionStatusBadge
                    record={record}
                  />

                </td>

                <td className="px-4 py-4 text-slate-600">

                  v{record.certificate_revision}

                </td>

                <td className="px-4 py-4 text-slate-600">

                  {record.attempt_count}

                </td>

                <td className="whitespace-nowrap px-4 py-4 text-slate-600">

                  {formatHistoryTimestamp(
                    record.created_at
                  )}

                </td>

                <td className="px-4 py-4">

                  <button
                    type="button"
                    className={buttonClass}
                    onClick={() => onViewRecord(record)}
                    aria-label={`View distribution for ${record.recipient_name}`}
                  >

                    <Eye size={16} />

                    View

                  </button>

                </td>

              </tr>

            ))}

          </tbody>

        </table>

      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 px-5 py-4">

        <p className="text-sm text-slate-500">

          Showing {start}–{end} of {totalRecords}

        </p>

        <div className="flex items-center gap-3">

          <button
            type="button"
            className={buttonClass}
            disabled={page === 0}
            onClick={() => onPageChange(page - 1)}
            aria-label="Previous page"
          >

            <ChevronLeft size={17} />

          </button>

          <span className="text-sm text-slate-600">

            Page {page + 1} of {totalPages}

          </span>

          <button
            type="button"
            className={buttonClass}
            disabled={page + 1 >= totalPages}
            onClick={() => onPageChange(page + 1)}
            aria-label="Next page"
          >

            <ChevronRight size={17} />

          </button>

        </div>

      </div>

    </section>
  )
}
