export const EVENT_STATUSES = [
  'draft',
  'active',
  'completed',
  'archived',
] as const

export type EventStatus = typeof EVENT_STATUSES[number]

export interface CertificateEvent {
  id: string
  name: string
  description: string
  event_date: string
  venue: string
  organizer: string
  status: EventStatus
  created_at: string
  updated_at: string
}

export interface EventInput {
  name: string
  description: string
  event_date: string
  venue: string
  organizer: string
  status: EventStatus
}
