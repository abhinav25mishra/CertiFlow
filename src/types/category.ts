export interface CertificateCategory {
  id: string
  event_id: string
  name: string
  description: string
  color: string
  created_at: string
  updated_at: string
}

export interface CategoryInput {
  event_id: string
  name: string
  description: string
  color: string
}

export const DEFAULT_CATEGORIES = [
  {
    name: 'Participant',
    description: 'Event participants',
    color: '#2563eb',
  },
  {
    name: 'Organizer',
    description: 'Event organizers',
    color: '#059669',
  },
  {
    name: 'Guest',
    description: 'Invited guests',
    color: '#9333ea',
  },
  {
    name: 'Volunteer',
    description: 'Event volunteers',
    color: '#d97706',
  },
  {
    name: 'Speaker',
    description: 'Event speakers',
    color: '#0891b2',
  },
  {
    name: 'Winner',
    description: 'Competition winners',
    color: '#dc2626',
  },
] as const
