import { z } from 'zod'
import { EVENT_STATUSES } from '../../types/event'

export const eventSchema = z.object({
  name: z.string()
    .trim()
    .min(1, 'Event name is required')
    .max(200, 'Event name is too long'),

  description: z.string()
    .trim()
    .max(2000, 'Description is too long'),

  event_date: z.iso.date({
    error: 'A valid event date is required',
  }),

  venue: z.string()
    .trim()
    .max(300, 'Venue is too long'),

  organizer: z.string()
    .trim()
    .max(200, 'Organizer name is too long'),

  status: z.enum(EVENT_STATUSES),
})
