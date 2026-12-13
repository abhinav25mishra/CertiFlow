import type {
  DistributionHistoryRecord,
} from '../../types/distribution-history'

export function createHistoryRecord(
  overrides: Partial<DistributionHistoryRecord> = {}
): DistributionHistoryRecord {

  return {

    id: 'distribution-001',
    certificate_id: 'certificate-001',
    event_id: 'event-001',
    recipient_id: 'recipient-001',

    certificate_revision: 1,

    certificate_file_path:
      'event-001/certificate-001/sample.pdf',

    recipient_name: 'Rahul Sharma',
    recipient_email: 'rahul@example.com',

    email_subject:
      'Your certificate for Annual Tech Fest',

    email_body:
      'Dear Rahul, please find attached your certificate.',

    status: 'accepted',
    provider: 'brevo',

    provider_message_id:
      'simulation-distribution-001',

    error_message: null,

    is_test: false,
    delivery_mode: 'simulation',

    attempt_count: 1,

    accepted_at:
      '2026-12-13T10:00:00Z',

    created_at:
      '2026-12-13T09:59:00Z',

    updated_at:
      '2026-12-13T10:00:00Z',

    eventName: 'Annual Tech Fest',

    ...overrides,
  }
}

export function createHistoryRecords(
  count: number
): DistributionHistoryRecord[] {

  return Array.from(
    { length: count },

    (_, index) => createHistoryRecord({

      id: `distribution-${index + 1}`,

      certificate_id:
        `certificate-${index + 1}`,

      recipient_id:
        `recipient-${index + 1}`,

      recipient_name:
        `Recipient ${index + 1}`,

      recipient_email:
        `recipient${index + 1}@example.com`,

      provider_message_id:
        `simulation-distribution-${index + 1}`,

    })
  )
}
