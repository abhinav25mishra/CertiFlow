import { supabase } from '../lib/supabase'

import { getEvents } from './event.service'

import type {
  CertificateDistribution,
} from '../types/distribution'

import type {
  CertificateEvent,
} from '../types/event'

import {
  HISTORY_MAX_RECORDS,
} from '../types/distribution-history'

import type {
  DistributionHistoryRecord,
} from '../types/distribution-history'

const FETCH_PAGE_SIZE = 200

export async function getDistributionHistory(
  eventId = 'all'
): Promise<DistributionHistoryRecord[]> {

  const events = await getEvents()

  return fetchDistributionHistory(
    events,
    eventId
  )
}

export async function fetchDistributionHistory(
  events: CertificateEvent[],
  eventId = 'all'
): Promise<DistributionHistoryRecord[]> {

  const eventMap = new Map(
    events.map(event => [
      event.id,
      event.name,
    ])
  )

  const records: DistributionHistoryRecord[] = []

  for (
    let from = 0;
    ;
    from += FETCH_PAGE_SIZE
  ) {

    let query = supabase
      .from('certificate_distributions')
      .select('*')
      .order('created_at', {
        ascending: false,
      })
      .order('id', {
        ascending: false,
      })

    if (eventId !== 'all') {
      query = query.eq(
        'event_id',
        eventId
      )
    }

    const { data, error } = await query.range(
      from,
      from + FETCH_PAGE_SIZE - 1
    )

    if (error) {
      throw new Error(
        'Unable to retrieve distribution history.'
      )
    }

    const batch =
      (data ?? []) as CertificateDistribution[]

    if (
      records.length + batch.length >
      HISTORY_MAX_RECORDS
    ) {
      throw new Error(
        'History exceeds the current 10,000 record limit. Select an individual event or contact the administrator.'
      )
    }

    for (const item of batch) {

      records.push({
        ...item,

        eventName:
          eventMap.get(item.event_id)
          ?? 'Unavailable event',
      })
    }

    if (batch.length < FETCH_PAGE_SIZE) {
      break
    }
  }

  return records
}
