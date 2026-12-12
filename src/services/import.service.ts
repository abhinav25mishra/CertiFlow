import { supabase } from '../lib/supabase'

import { z } from 'zod'

import {
  recipientInputSchema,
  importMetadataSchema,
} from '../features/recipients/recipient.schema'

import {
  MAX_IMPORT_ROWS,
} from '../types/recipient'

import type {
  RecipientInput,
  ImportFileType,
  ImportSummary,
} from '../types/recipient'

export interface BulkImportInput {
  eventId: string
  fileName: string
  fileType: ImportFileType
  summary: ImportSummary
  recipients: RecipientInput[]
}

const importResultSchema = z.object({
  importId: z.uuid(),

  totalRows: z.number()
    .int()
    .min(1)
    .max(MAX_IMPORT_ROWS),

  validRows: z.number().int().min(0),

  invalidRows: z.number().int().min(0),

  duplicateRows: z.number().int().min(0),

  importedRows: z.number().int().min(0),
}).refine(
  result =>
    result.validRows +
    result.invalidRows +
    result.duplicateRows === result.totalRows &&
    result.importedRows === result.validRows,
  {
    message: 'Invalid import result totals.',
  }
)

export type BulkImportResult =
  z.infer<typeof importResultSchema>

export async function importRecipients(
  input: BulkImportInput
): Promise<BulkImportResult> {

  const metadata = importMetadataSchema.parse({
    event_id: input.eventId,
    file_name: input.fileName,
    file_type: input.fileType,
    total_rows: input.summary.totalRows,
    valid_rows: input.summary.validRows,
    invalid_rows: input.summary.invalidRows,
    duplicate_rows: input.summary.duplicateRows,
  })

  const recipients = z
    .array(recipientInputSchema)
    .min(1, 'No valid recipients to import.')
    .max(MAX_IMPORT_ROWS)
    .parse(input.recipients)

  if (recipients.length !== metadata.valid_rows) {
    throw new Error(
      'Recipient count does not match the import summary.'
    )
  }

  if (
    recipients.some(
      recipient =>
        recipient.event_id !== metadata.event_id
    )
  ) {
    throw new Error(
      'All recipients must belong to the selected event.'
    )
  }

  const { data, error } = await supabase.rpc(
    'import_recipients',
    {
      p_event_id: metadata.event_id,

      p_file_name: metadata.file_name,

      p_file_type: metadata.file_type,

      p_total_rows: metadata.total_rows,

      p_invalid_rows: metadata.invalid_rows,

      p_duplicate_rows: metadata.duplicate_rows,

      p_rows: recipients.map(recipient => ({
        category_id: recipient.category_id,
        full_name: recipient.full_name,
        email: recipient.email,
      })),
    }
  )

  if (error) {

    if (error.code === '42501') {
      throw new Error(
        'Administrator access is required.'
      )
    }

    if (error.code === '23503') {
      throw new Error(
        'An event or category is no longer valid. Refresh the import preview.'
      )
    }

    if (
      error.code === '23514' ||
      error.code === '22023' ||
      error.code === '23502'
    ) {
      throw new Error(
        'Import validation failed. No recipients were saved by this transaction.'
      )
    }

    throw new Error(
      'Unable to confirm the import. Check recipient records and import history before retrying.'
    )
  }

  return importResultSchema.parse(data)
}
