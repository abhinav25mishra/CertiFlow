import { supabase } from '../lib/supabase'
import { eventSchema } from '../features/events/event.schema'
import type {
  CertificateEvent,
  EventInput,
} from '../types/event'

export async function getEvents(): Promise<CertificateEvent[]> {
  const pageSize = 500
  const events: CertificateEvent[] = []
  let offset = 0

  while (true) {
    const { data, error } = await supabase
      .from('events')
      .select('*')
      .order('event_date', { ascending: false })
      .order('id', { ascending: true })
      .range(offset, offset + pageSize - 1)

    if (error) {
      throw new Error('Unable to load events.')
    }

    events.push(...(data as CertificateEvent[]))

    if (data.length < pageSize) break

    offset += pageSize
  }

  return events
}

export async function getEvent(
  id: string
): Promise<CertificateEvent> {
  const { data, error } = await supabase
    .from('events')
    .select('*')
    .eq('id', id)
    .single()

  if (error) {
    throw new Error('Event not found or access denied.')
  }

  return data as CertificateEvent
}

export async function createEvent(
  input: EventInput
): Promise<CertificateEvent> {
  const validated = eventSchema.parse(input)

  const { data, error } = await supabase
    .from('events')
    .insert(validated)
    .select()
    .single()

  if (error) {
    throw new Error('Unable to create event.')
  }

  return data as CertificateEvent
}

export async function updateEvent(
  id: string,
  input: EventInput
): Promise<CertificateEvent> {
  const validated = eventSchema.parse(input)

  const { data, error } = await supabase
    .from('events')
    .update(validated)
    .eq('id', id)
    .select()
    .single()

  if (error) {
    throw new Error('Unable to update event.')
  }

  return data as CertificateEvent
}

export async function deleteEvent(
  id: string
): Promise<void> {
  const { data, error } = await supabase
    .from('events')
    .delete()
    .eq('id', id)
    .select('id')
    .single()

  if (error?.code === '23503') {
    throw new Error(
      'This event has associated records. Archive it instead.'
    )
  }

  if (error || !data) {
    throw new Error('Unable to delete event.')
  }
}

export async function getEventCount(): Promise<number> {
  const { count, error } = await supabase
    .from('events')
    .select('id', {
      count: 'exact',
      head: true,
    })

  if (error) {
    throw new Error('Unable to retrieve event count.')
  }

  return count ?? 0
}
