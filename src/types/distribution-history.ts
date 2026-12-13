import type {
  CertificateDistribution,
  DeliveryMode,
  DistributionStatus,
} from './distribution'

export type HistoryModeFilter =
  DeliveryMode | 'all'

export type HistoryStatusFilter =
  DistributionStatus | 'all'

export type HistorySortOrder =
  'newest' | 'oldest'

export interface DistributionHistoryFilters {
  eventId: string
  search: string
  mode: HistoryModeFilter
  status: HistoryStatusFilter
  dateFrom: string
  dateTo: string
  sortOrder: HistorySortOrder
}

export interface DistributionHistoryRecord
  extends CertificateDistribution {

  eventName: string
}

export interface DistributionHistoryStatistics {
  totalRecords: number
  totalAttempts: number

  successfulSimulations: number
  testAccepted: number
  liveAccepted: number

  failed: number
  processing: number
  unknown: number

  acceptedRecords: number
  acceptanceRate: number
}

export interface DistributionHistoryPagination {
  page: number
  pageSize: number
  totalRecords: number
  totalPages: number
}

export const HISTORY_PAGE_SIZE = 15

export const HISTORY_MAX_RECORDS = 10000

export const DEFAULT_HISTORY_FILTERS:
  DistributionHistoryFilters = {

  eventId: 'all',
  search: '',
  mode: 'all',
  status: 'all',
  dateFrom: '',
  dateTo: '',
  sortOrder: 'newest',
}
