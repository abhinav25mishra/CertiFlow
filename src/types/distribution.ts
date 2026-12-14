export type DeliveryMode =
  | 'simulation'
  | 'test'
  | 'live'

export type DistributionStatus =
  | 'sending'
  | 'accepted'
  | 'failed'
  | 'unknown'

export interface CertificateDistribution {
  id: string
  certificate_id: string
  event_id: string
  recipient_id: string
  certificate_revision: number
  certificate_file_path: string
  recipient_name: string
  recipient_email: string
  email_subject: string
  email_body: string
  status: DistributionStatus
  provider: 'brevo'
  provider_message_id: string | null
  error_message: string | null
  is_test: boolean
  delivery_mode: DeliveryMode
  attempt_count: number
  accepted_at: string | null
  created_at: string
  updated_at: string
}

export interface DistributionConfig {
  mode: DeliveryMode
  simulation: boolean
  maxPdfSize: number
  senderName?: string
  senderEmail?: string | null
  providerConfigured?: boolean
  testEmail?: string | null
}

export interface EmailTemplate {
  subject: string
  body: string
}

export interface DistributionRequest {
  action: 'send'
  certificateId: string
  expectedRevision: number
  expectedEmail: string
  expectedMode: DeliveryMode
  expectedSenderName?: string
  expectedSenderEmail?: string | null
  expectedTestEmail?: string
  subject: string
  body: string
  retry: boolean
  confirmed: true
}

export interface DistributionResult {
  status: 'simulated' | 'accepted' | 'skipped'
  mode: DeliveryMode
  distributionId: string
  message: string
  attachmentName?: string
  attachmentSize?: number
}

export const DEFAULT_EMAIL_TEMPLATE: EmailTemplate = {
  subject: 'Your certificate for {{event}}',
  body: [
    'Dear {{name}},',
    '',
    'Thank you for being a part of {{event}}.',
    '',
    'Please find attached your certificate for the category {{category}}.',
    '',
    'We sincerely appreciate your contribution and participation.',
    '',
    'Best regards,',
    'Event Organizing Committee',
  ].join('\n'),
}
