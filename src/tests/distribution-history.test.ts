import {
  describe,
  expect,
  it,
} from 'vitest'

import {
  DEFAULT_HISTORY_FILTERS,
} from '../types/distribution-history'

import type {
  DistributionHistoryFilters,
} from '../types/distribution-history'

import {
  validateHistoryDate,
  validateHistoryDateRange,
  filterDistributionHistory,
  calculateDistributionStatistics,
  paginateDistributionHistory,
  formatDistributionStatus,
  formatDeliveryMode,
  formatHistoryTimestamp,
} from '../features/history/distribution-history'

import {
  createHistoryRecord,
  createHistoryRecords,
} from './fixtures/distribution-history'

const filters = (
  overrides: Partial<DistributionHistoryFilters> = {}
): DistributionHistoryFilters => ({
  ...DEFAULT_HISTORY_FILTERS,
  ...overrides,
})

describe('History date validation', () => {

  it('accepts a valid date', () => {
    expect(
      validateHistoryDate('2026-12-13')
    ).toBe(true)
  })

  it('accepts a valid leap-year date', () => {
    expect(
      validateHistoryDate('2028-02-29')
    ).toBe(true)
  })

  it('rejects an invalid leap-year date', () => {
    expect(
      validateHistoryDate('2026-02-29')
    ).toBe(false)
  })

  it('rejects an impossible calendar date', () => {
    expect(
      validateHistoryDate('2026-04-31')
    ).toBe(false)
  })

  it('rejects an invalid date format', () => {
    expect(
      validateHistoryDate('13/12/2026')
    ).toBe(false)
  })

  it('rejects an invalid month', () => {
    expect(
      validateHistoryDate('2026-13-01')
    ).toBe(false)
  })

  it('accepts an empty date range', () => {
    expect(
      validateHistoryDateRange('', '')
    ).toBe(true)
  })

  it('accepts an ordered date range', () => {
    expect(
      validateHistoryDateRange(
        '2026-12-01',
        '2026-12-13'
      )
    ).toBe(true)
  })

  it('accepts a same-day date range', () => {
    expect(
      validateHistoryDateRange(
        '2026-12-13',
        '2026-12-13'
      )
    ).toBe(true)
  })

  it('rejects a reversed date range', () => {
    expect(
      validateHistoryDateRange(
        '2026-12-14',
        '2026-12-13'
      )
    ).toBe(false)
  })

  it('rejects an invalid range endpoint', () => {
    expect(
      validateHistoryDateRange(
        '',
        'invalid-date'
      )
    ).toBe(false)
  })
})

describe('Distribution history filtering', () => {

  const records = [
    createHistoryRecord(),

    createHistoryRecord({
      id: 'distribution-002',
      recipient_name: 'Priya Das',
      recipient_email: 'priya@example.com',
      event_id: 'event-002',
      eventName: 'Science Exhibition',
      delivery_mode: 'live',
      provider_message_id: 'provider-message-002',
      status: 'accepted',
    }),

    createHistoryRecord({
      id: 'distribution-003',
      recipient_name: 'Amit Roy',
      recipient_email: 'amit@example.com',
      status: 'failed',
      provider_message_id: null,
      accepted_at: null,
    }),
  ]

  it('returns all records by default', () => {
    expect(
      filterDistributionHistory(records, filters())
    ).toHaveLength(3)
  })

  it('searches names case-insensitively', () => {
    expect(
      filterDistributionHistory(
        records,
        filters({ search: 'RAHUL' })
      )
    ).toHaveLength(1)
  })

  it('trims search whitespace', () => {
    expect(
      filterDistributionHistory(
        records,
        filters({ search: '  Rahul  ' })
      )
    ).toHaveLength(1)
  })

  it('searches recipient email addresses', () => {
    expect(
      filterDistributionHistory(
        records,
        filters({ search: 'priya@example.com' })
      )
    ).toHaveLength(1)
  })

  it('searches event names', () => {
    expect(
      filterDistributionHistory(
        records,
        filters({ search: 'science exhibition' })
      )
    ).toHaveLength(1)
  })

  it('searches email subjects', () => {
    expect(
      filterDistributionHistory(
        records,
        filters({ search: 'your certificate' })
      )
    ).toHaveLength(3)
  })

  it('searches distribution identifiers', () => {
    expect(
      filterDistributionHistory(
        records,
        filters({ search: 'distribution-002' })
      )
    ).toHaveLength(1)
  })

  it('searches provider message identifiers', () => {
    expect(
      filterDistributionHistory(
        records,
        filters({ search: 'provider-message-002' })
      )
    ).toHaveLength(1)
  })

  it('filters by event', () => {
    expect(
      filterDistributionHistory(
        records,
        filters({ eventId: 'event-002' })
      )
    ).toHaveLength(1)
  })

  it('filters simulation records', () => {
    expect(
      filterDistributionHistory(
        records,
        filters({ mode: 'simulation' })
      )
    ).toHaveLength(2)
  })

  it('filters live records', () => {
    expect(
      filterDistributionHistory(
        records,
        filters({ mode: 'live' })
      )
    ).toHaveLength(1)
  })

  it('filters failed records', () => {
    expect(
      filterDistributionHistory(
        records,
        filters({ status: 'failed' })
      )
    ).toHaveLength(1)
  })

  it('combines multiple filters', () => {
    expect(
      filterDistributionHistory(
        records,
        filters({
          mode: 'simulation',
          status: 'failed',
          search: 'amit',
        })
      )
    ).toHaveLength(1)
  })

  it('returns an empty result for no matches', () => {
    expect(
      filterDistributionHistory(
        records,
        filters({ search: 'nonexistent-recipient' })
      )
    ).toEqual([])
  })

  it('returns no records for invalid date ranges', () => {
    expect(
      filterDistributionHistory(
        records,
        filters({
          dateFrom: '2026-12-15',
          dateTo: '2026-12-13',
        })
      )
    ).toEqual([])
  })

  it('does not mutate the original record array', () => {

    const snapshot = [...records]

    filterDistributionHistory(
      records,
      filters({ sortOrder: 'oldest' })
    )

    expect(records).toEqual(snapshot)
  })
})

describe('IST date boundary filtering', () => {

  const records = [

    createHistoryRecord({
      id: 'before',
      created_at: '2026-12-12T18:29:59.999Z',
    }),

    createHistoryRecord({
      id: 'start',
      created_at: '2026-12-12T18:30:00.000Z',
    }),

    createHistoryRecord({
      id: 'end',
      created_at: '2026-12-13T18:29:59.999Z',
    }),

    createHistoryRecord({
      id: 'after',
      created_at: '2026-12-13T18:30:00.000Z',
    }),
  ]

  it('includes the beginning of an IST day', () => {

    const result =
      filterDistributionHistory(
        records,
        filters({ dateFrom: '2026-12-13' })
      )

    expect(
      result.map(record => record.id)
    ).toContain('start')
  })

  it('excludes records before the starting day', () => {

    const result =
      filterDistributionHistory(
        records,
        filters({ dateFrom: '2026-12-13' })
      )

    expect(
      result.map(record => record.id)
    ).not.toContain('before')
  })

  it('includes the final millisecond of a day', () => {

    const result =
      filterDistributionHistory(
        records,
        filters({ dateTo: '2026-12-13' })
      )

    expect(
      result.map(record => record.id)
    ).toContain('end')
  })

  it('excludes records from the following day', () => {

    const result =
      filterDistributionHistory(
        records,
        filters({ dateTo: '2026-12-13' })
      )

    expect(
      result.map(record => record.id)
    ).not.toContain('after')
  })

  it('filters a complete single IST day', () => {

    const result =
      filterDistributionHistory(
        records,
        filters({
          dateFrom: '2026-12-13',
          dateTo: '2026-12-13',
        })
      )

    expect(result).toHaveLength(2)
  })

  it('sorts records newest first', () => {

    const result =
      filterDistributionHistory(
        records,
        filters({ sortOrder: 'newest' })
      )

    expect(result[0].id).toBe('after')
  })

  it('sorts records oldest first', () => {

    const result =
      filterDistributionHistory(
        records,
        filters({ sortOrder: 'oldest' })
      )

    expect(result[0].id).toBe('before')
  })
})

describe('Distribution statistics', () => {

  const records = [

    createHistoryRecord(),

    createHistoryRecord({
      delivery_mode: 'test',
      is_test: true,
      attempt_count: 2,
    }),

    createHistoryRecord({
      delivery_mode: 'live',
      attempt_count: 3,
    }),

    createHistoryRecord({
      status: 'failed',
      accepted_at: null,
    }),

    createHistoryRecord({
      status: 'sending',
      accepted_at: null,
    }),

    createHistoryRecord({
      status: 'unknown',
      accepted_at: null,
    }),
  ]

  const statistics =
    calculateDistributionStatistics(records)

  it('counts total distribution records', () => {
    expect(statistics.totalRecords).toBe(6)
  })

  it('counts total attempts', () => {
    expect(statistics.totalAttempts).toBe(9)
  })

  it('counts successful simulations independently', () => {
    expect(statistics.successfulSimulations).toBe(1)
  })

  it('counts test acceptance independently', () => {
    expect(statistics.testAccepted).toBe(1)
  })

  it('counts live acceptance independently', () => {
    expect(statistics.liveAccepted).toBe(1)
  })

  it('counts failed records', () => {
    expect(statistics.failed).toBe(1)
  })

  it('counts processing records', () => {
    expect(statistics.processing).toBe(1)
  })

  it('counts unknown outcomes', () => {
    expect(statistics.unknown).toBe(1)
  })

  it('counts accepted records', () => {
    expect(statistics.acceptedRecords).toBe(3)
  })

  it('calculates record acceptance percentage', () => {
    expect(statistics.acceptanceRate).toBe(50)
  })

  it('handles an empty dataset', () => {

    const result =
      calculateDistributionStatistics([])

    expect(result.totalRecords).toBe(0)
    expect(result.totalAttempts).toBe(0)
    expect(result.acceptanceRate).toBe(0)
  })
})

describe('History pagination', () => {

  const records = createHistoryRecords(35)

  it('returns 15 records on the first page', () => {

    expect(
      paginateDistributionHistory(records, 0)
        .records
    ).toHaveLength(15)
  })

  it('returns 15 records on the second page', () => {

    expect(
      paginateDistributionHistory(records, 1)
        .records
    ).toHaveLength(15)
  })

  it('returns remaining records on the last page', () => {

    expect(
      paginateDistributionHistory(records, 2)
        .records
    ).toHaveLength(5)
  })

  it('calculates the total page count', () => {

    expect(
      paginateDistributionHistory(records, 0)
        .totalPages
    ).toBe(3)
  })

  it('clamps a negative page number', () => {

    expect(
      paginateDistributionHistory(records, -1)
        .page
    ).toBe(0)
  })

  it('clamps a page beyond the final page', () => {

    expect(
      paginateDistributionHistory(records, 99)
        .page
    ).toBe(2)
  })

  it('handles an empty record collection', () => {

    const result =
      paginateDistributionHistory([], 0)

    expect(result.records).toEqual([])
    expect(result.totalPages).toBe(1)
    expect(result.totalRecords).toBe(0)
  })

  it('supports custom page sizes', () => {

    expect(
      paginateDistributionHistory(
        records,
        0,
        10
      ).records
    ).toHaveLength(10)
  })

  it('handles an invalid page size', () => {

    expect(
      paginateDistributionHistory(
        records,
        0,
        0
      ).pageSize
    ).toBe(1)
  })

  it('handles a non-finite page number', () => {

    expect(
      paginateDistributionHistory(
        records,
        Number.NaN
      ).page
    ).toBe(0)
  })

  it('paginates a dataset of 10000 records', () => {

    const result =
      paginateDistributionHistory(
        createHistoryRecords(10000),
        0
      )

    expect(result.totalRecords).toBe(10000)
    expect(result.totalPages).toBe(667)
    expect(result.records).toHaveLength(15)
  })
})

describe('Distribution display formatting', () => {

  it('labels simulations correctly', () => {

    expect(
      formatDistributionStatus(
        createHistoryRecord()
      )
    ).toBe('Simulated')
  })

  it('labels test acceptance correctly', () => {

    expect(
      formatDistributionStatus(
        createHistoryRecord({
          delivery_mode: 'test',
        })
      )
    ).toBe('Test accepted')
  })

  it('labels live provider acceptance correctly', () => {

    expect(
      formatDistributionStatus(
        createHistoryRecord({
          delivery_mode: 'live',
        })
      )
    ).toBe('Provider accepted')
  })

  it('labels failed records correctly', () => {

    expect(
      formatDistributionStatus(
        createHistoryRecord({
          status: 'failed',
        })
      )
    ).toBe('Failed')
  })

  it('labels processing records correctly', () => {

    expect(
      formatDistributionStatus(
        createHistoryRecord({
          status: 'sending',
        })
      )
    ).toBe('Processing')
  })

  it('labels uncertain outcomes correctly', () => {

    expect(
      formatDistributionStatus(
        createHistoryRecord({
          status: 'unknown',
        })
      )
    ).toBe('Unknown outcome')
  })

  it('formats simulation mode', () => {
    expect(
      formatDeliveryMode('simulation')
    ).toBe('Simulation')
  })

  it('formats test mode', () => {
    expect(
      formatDeliveryMode('test')
    ).toBe('Test')
  })

  it('formats live mode', () => {
    expect(
      formatDeliveryMode('live')
    ).toBe('Live')
  })

  it('handles missing timestamps', () => {
    expect(
      formatHistoryTimestamp(null)
    ).toBe('—')
  })

  it('handles invalid timestamps', () => {
    expect(
      formatHistoryTimestamp('not-a-date')
    ).toBe('Invalid date')
  })
})
