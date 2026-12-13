import type {
  DistributionHistoryRecord,
} from '../../types/distribution-history'

import {
  formatDistributionStatus,
  formatDeliveryMode,
} from '../../features/history/distribution-history'

interface Props {
  record: DistributionHistoryRecord
}

export function DistributionStatusBadge({
  record,
}: Props) {

  const colors = {

    accepted:
      'bg-emerald-50 text-emerald-700',

    failed:
      'bg-red-50 text-red-700',

    sending:
      'bg-amber-50 text-amber-700',

    unknown:
      'bg-slate-100 text-slate-700',

  }

  return (

    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${colors[record.status]}`}
    >

      {formatDistributionStatus(record)}

    </span>
  )
}

export function DeliveryModeBadge({
  record,
}: Props) {

  const colors = {

    simulation:
      'bg-indigo-50 text-indigo-700',

    test:
      'bg-violet-50 text-violet-700',

    live:
      'bg-blue-50 text-blue-700',

  }

  return (

    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${colors[record.delivery_mode]}`}
    >

      {formatDeliveryMode(
        record.delivery_mode
      )}

    </span>
  )
}
