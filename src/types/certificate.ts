export const CERTIFICATE_STATUSES = [
  'pending',
  'generating',
  'generated',
  'failed',
] as const

export type CertificateStatus =
  typeof CERTIFICATE_STATUSES[number]

export interface GeneratedCertificate {
  revision: number
  id: string
  event_id: string
  recipient_id: string
  category_id: string
  template_id: string
  recipient_name: string
  category_name: string
  template_name: string
  file_path: string | null
  file_size: number | null
  status: CertificateStatus
  error_message: string | null
  generated_at: string | null
  created_at: string
  updated_at: string
}

export interface CertificateInput {
  event_id: string
  recipient_id: string
  category_id: string
  template_id: string
  recipient_name: string
  category_name: string
  template_name: string
}

export interface CertificateStatistics {
  totalRecipients: number
  readyRecipients: number
  missingTemplates: number
  pending: number
  generating: number
  generated: number
  failed: number
}

export interface CertificateBatchProgress {
  total: number
  processed: number
  generated: number
  failed: number
  skipped: number
  currentRecipient: string | null
}

export interface CertificateBatchResult {
  recipientId: string
  recipientName: string
  certificateId: string | null
  status: 'generated' | 'failed' | 'skipped'
  error?: string
}

export const CERTIFICATE_STORAGE_BUCKET =
  'generated-certificates'

export const MAX_CERTIFICATE_FILE_SIZE =
  20 * 1024 * 1024

export const CERTIFICATE_BATCH_SIZE = 100
