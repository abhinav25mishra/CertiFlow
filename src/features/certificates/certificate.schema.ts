import { z } from 'zod'

import {
  CERTIFICATE_STATUSES,
  MAX_CERTIFICATE_FILE_SIZE,
} from '../../types/certificate'

const nameSchema = z
  .string()
  .trim()
  .min(1, 'Name is required.')
  .max(200, 'Name is too long.')

export const certificateStatusSchema =
  z.enum(CERTIFICATE_STATUSES)

export const certificateInputSchema = z.object({
  event_id: z.uuid(),
  recipient_id: z.uuid(),
  category_id: z.uuid(),
  template_id: z.uuid(),
  recipient_name: nameSchema,
  category_name: nameSchema,
  template_name: nameSchema,
})

export const certificateFileSizeSchema = z
  .number()
  .int()
  .min(1, 'Certificate file is empty.')
  .max(
    MAX_CERTIFICATE_FILE_SIZE,
    'Certificate exceeds the 20 MB limit.'
  )

export const generationErrorSchema = z
  .string()
  .trim()
  .min(1)
  .max(2000)

export function createCertificatePath(
  eventId: string,
  certificateId: string
): string {
  const event = z.uuid().parse(eventId)
  const certificate = z.uuid().parse(certificateId)

  return `${event}/${certificate}.pdf`
}

export function createCertificateFilename(
  recipientName: string,
  certificateId: string
): string {
  const id = z.uuid().parse(certificateId)

  const safeName = recipientName
    .normalize('NFC')
    .replace(/[<>:"/\\|?*]/g, '_')
    .replace(/\s+/g, '_')
    .replace(/^\.+|\.+$/g, '')
    .slice(0, 100)
    .trim()

  return `Certificate_${safeName || 'Recipient'}_${id}.pdf`
}
