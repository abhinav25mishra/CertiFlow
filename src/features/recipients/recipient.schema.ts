import { z } from 'zod'

import {
  MAX_IMPORT_ROWS,
} from '../../types/recipient'

export function normalizeRecipientName(
  value: string
): string {
  return value
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .trim()
}

export function normalizeRecipientEmail(
  value: string | null | undefined
): string | null {
  const normalized = value
    ?.trim()
    .toLowerCase()

  return normalized || null
}

export function normalizeCategoryName(
  value: string
): string {
  return value
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

export const recipientNameSchema = z
  .string()
  .transform(normalizeRecipientName)
  .pipe(
    z.string()
      .min(1, 'Recipient name is required.')
      .max(200, 'Recipient name is too long.')
      .refine(
        value => !Array.from(value).some(character => {
          const point = character.charCodeAt(0)
          return point < 32 || point === 127
        }),
        'Recipient name contains invalid characters.'
      )
  )

export const recipientEmailSchema = z
  .union([
    z.string(),
    z.null(),
    z.undefined(),
  ])
  .transform(normalizeRecipientEmail)
  .pipe(
    z.union([
      z.string()
        .max(254, 'Email address is too long.')
        .pipe(
          z.email('Invalid email address.')
        ),
      z.null(),
    ])
  )

export const recipientInputSchema = z.object({
  event_id: z.uuid('Invalid event.'),

  category_id: z.uuid(
    'Invalid recipient category.'
  ),

  full_name: recipientNameSchema,

  email: recipientEmailSchema,
})

export const importMetadataSchema = z.object({
  event_id: z.uuid(),

  file_name: z.string()
    .trim()
    .min(1)
    .max(255),

  file_type: z.enum(['xlsx', 'csv']),

  total_rows: z.number()
    .int()
    .min(1)
    .max(MAX_IMPORT_ROWS),

  valid_rows: z.number()
    .int()
    .min(0),

  invalid_rows: z.number()
    .int()
    .min(0),

  duplicate_rows: z.number()
    .int()
    .min(0),
}).refine(
  value =>
    value.valid_rows +
    value.invalid_rows +
    value.duplicate_rows === value.total_rows,
  {
    message: 'Import row totals do not match.',
  }
)

export function createRecipientIdentity(
  categoryId: string,
  fullName: string,
  email: string | null
): string {
  return JSON.stringify([
    categoryId,
    normalizeRecipientName(fullName).toLowerCase(),
    normalizeRecipientEmail(email) ?? '',
  ])
}
