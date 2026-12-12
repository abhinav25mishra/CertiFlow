export interface Recipient {
  id: string
  event_id: string
  category_id: string
  full_name: string
  email: string | null
  import_id: string | null
  created_at: string
  updated_at: string
}

export interface RecipientInput {
  event_id: string
  category_id: string
  full_name: string
  email: string | null
}

export interface RecipientImport {
  id: string
  event_id: string
  file_name: string
  file_type: 'xlsx' | 'csv'
  total_rows: number
  valid_rows: number
  invalid_rows: number
  duplicate_rows: number
  imported_rows: number
  created_at: string
}

export type ImportFileType = 'xlsx' | 'csv'

export type ImportRowStatus =
  | 'valid'
  | 'invalid'
  | 'duplicate'

export interface SpreadsheetData {
  fileName: string
  fileType: ImportFileType
  headers: string[]
  rows: string[][]
}

export interface ColumnMapping {
  fullName: number | null
  email: number | null
  category: number | null
}

export interface ImportPreviewRow {
  rowNumber: number
  fullName: string
  email: string | null
  categoryName: string
  categoryId: string | null
  status: ImportRowStatus
  errors: string[]
}

export interface ImportSummary {
  totalRows: number
  validRows: number
  invalidRows: number
  duplicateRows: number
  missingEmails: number
}

export const MAX_IMPORT_ROWS = 10000

export const MAX_IMPORT_FILE_SIZE =
  10 * 1024 * 1024
