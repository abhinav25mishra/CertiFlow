import {
  HISTORY_PAGE_SIZE,
} from '../../types/distribution-history'

import type {
  DistributionHistoryRecord,
  DistributionHistoryFilters,
  DistributionHistoryStatistics,
} from '../../types/distribution-history'

export function validateHistoryDate(
  value: string
): boolean {

  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false
  }

  const date = new Date(
    `${value}T00:00:00Z`
  )

  return (
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  )
}

export function validateHistoryDateRange(
  dateFrom: string,
  dateTo: string
): boolean {

  if (dateFrom && !validateHistoryDate(dateFrom)) {
    return false
  }

  if (dateTo && !validateHistoryDate(dateTo)) {
    return false
  }

  if (!dateFrom || !dateTo) {
    return true
  }

  return dateFrom <= dateTo
}

export function filterDistributionHistory(
  records: DistributionHistoryRecord[],
  filters: DistributionHistoryFilters
): DistributionHistoryRecord[] {

  if (
    !validateHistoryDateRange(
      filters.dateFrom,
      filters.dateTo
    )
  ) {
    return []
  }

  const search =
    filters.search.trim().toLowerCase()

  const startDate = filters.dateFrom
    ? new Date(
        `${filters.dateFrom}T00:00:00+05:30`
      ).getTime()
    : null

  const endDate = filters.dateTo
    ? new Date(
        `${filters.dateTo}T23:59:59.999+05:30`
      ).getTime()
    : null

  const filtered = records.filter(record => {

    if (
      filters.eventId !== 'all' &&
      record.event_id !== filters.eventId
    ) {
      return false
    }

    if (
      filters.mode !== 'all' &&
      record.delivery_mode !== filters.mode
    ) {
      return false
    }

    if (
      filters.status !== 'all' &&
      record.status !== filters.status
    ) {
      return false
    }

    if (search) {

      const searchable = [
        record.recipient_name,
        record.recipient_email,
        record.eventName,
        record.email_subject,
        record.id,
        record.provider_message_id ?? '',
      ]
        .join(' ')
        .toLowerCase()

      if (!searchable.includes(search)) {
        return false
      }
    }

    const createdAt =
      new Date(record.created_at).getTime()

    if (
      startDate !== null &&
      createdAt < startDate
    ) {
      return false
    }

    if (
      endDate !== null &&
      createdAt > endDate
    ) {
      return false
    }

    return true
  })

  return filtered.sort((first, second) => {

    const difference =
      new Date(first.created_at).getTime() -
      new Date(second.created_at).getTime()

    const comparison =
      difference || first.id.localeCompare(second.id)

    return filters.sortOrder === 'oldest'
      ? comparison
      : -comparison
  })
}

export function calculateDistributionStatistics(
  records: DistributionHistoryRecord[]
): DistributionHistoryStatistics {

  const statistics: DistributionHistoryStatistics = {

    totalRecords: records.length,
    totalAttempts: 0,

    successfulSimulations: 0,
    testAccepted: 0,
    liveAccepted: 0,

    failed: 0,
    processing: 0,
    unknown: 0,

    acceptedRecords: 0,
    acceptanceRate: 0,
  }

  for (const record of records) {

    statistics.totalAttempts +=
      record.attempt_count

    if (record.status === 'accepted') {

      statistics.acceptedRecords++

      switch (record.delivery_mode) {

        case 'simulation':
          statistics.successfulSimulations++
          break

        case 'test':
          statistics.testAccepted++
          break

        case 'live':
          statistics.liveAccepted++
          break
      }

    } else if (record.status === 'failed') {

      statistics.failed++

    } else if (record.status === 'sending') {

      statistics.processing++

    } else if (record.status === 'unknown') {

      statistics.unknown++
    }
  }

  statistics.acceptanceRate =
    statistics.totalRecords > 0

      ? Math.round(
          statistics.acceptedRecords /
          statistics.totalRecords * 100
        )

      : 0

  return statistics
}

export function paginateDistributionHistory(
  records: DistributionHistoryRecord[],
  page: number,
  pageSize = HISTORY_PAGE_SIZE
) {

  const safePageSize =
    Number.isFinite(pageSize)
      ? Math.max(1, Math.floor(pageSize))
      : HISTORY_PAGE_SIZE

  const requestedPage =
    Number.isFinite(page)
      ? Math.floor(page)
      : 0

  const totalPages = Math.max(
    1,
    Math.ceil(
      records.length / safePageSize
    )
  )

  const safePage = Math.max(
    0,
    Math.min(
      requestedPage,
      totalPages - 1
    )
  )

  const start = safePage * safePageSize

  return {

    records: records.slice(
      start,
      start + safePageSize
    ),

    page: safePage,
    pageSize: safePageSize,
    totalRecords: records.length,
    totalPages,
  }
}

export function formatDistributionStatus(
  record: DistributionHistoryRecord
): string {

  switch (record.status) {

    case 'accepted':

      if (record.delivery_mode === 'simulation') {
        return 'Simulated'
      }

      if (record.delivery_mode === 'test') {
        return 'Test accepted'
      }

      return 'Provider accepted'

    case 'failed':
      return 'Failed'

    case 'sending':
      return 'Processing'

    case 'unknown':
      return 'Unknown outcome'

    default:
      return 'Unrecognized status'
  }
}

export function formatDeliveryMode(
  mode: DistributionHistoryRecord['delivery_mode']
): string {

  switch (mode) {

    case 'simulation':
      return 'Simulation'

    case 'test':
      return 'Test'

    case 'live':
      return 'Live'

    default:
      return 'Unknown'
  }
}

export function formatHistoryTimestamp(
  value: string | null
): string {

  if (!value) {
    return '—'
  }

  const date = new Date(value)

  if (!Number.isFinite(date.getTime())) {
    return 'Invalid date'
  }

  return new Intl.DateTimeFormat('en-IN', {

    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',

  }).format(date)
}
