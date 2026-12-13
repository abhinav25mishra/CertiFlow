import Papa from 'papaparse'

import { saveAs } from 'file-saver'

import type {
  DistributionHistoryRecord,
} from '../types/distribution-history'

import {
  formatDeliveryMode,
  formatDistributionStatus,
} from '../features/history/distribution-history'

const REPORT_FIELDS = [
  'Distribution ID',
  'Event Name',
  'Recipient Name',
  'Recipient Email',
  'Certificate ID',
  'Certificate Revision',
  'Delivery Mode',
  'Status',
  'Email Subject',
  'Attempts',
  'Provider',
  'Provider Message ID',
  'Error Message',
  'Created At (UTC)',
  'Accepted At (UTC)',
  'Updated At (UTC)',
]

export function escapeReportCell(
  value: string
): string {

  if (
    /^[\s\uFEFF]*[=+\-@＝＋－＠]/u.test(value) ||
    /^[\t\r\n]/u.test(value)
  ) {
    return `'${value}`
  }

  return value
}

export function createDistributionCsv(
  records: DistributionHistoryRecord[]
): string {

  const data = records.map(record => [

    record.id,
    record.eventName,
    record.recipient_name,
    record.recipient_email,
    record.certificate_id,
    record.certificate_revision,

    formatDeliveryMode(
      record.delivery_mode
    ),

    formatDistributionStatus(record),

    record.email_subject,
    record.attempt_count,
    record.provider,
    record.provider_message_id ?? '',
    record.error_message ?? '',
    record.created_at,
    record.accepted_at ?? '',
    record.updated_at,

  ].map(value =>

    typeof value === 'string'
      ? escapeReportCell(value)
      : value

  ))

  return Papa.unparse(
    {
      fields: REPORT_FIELDS,
      data,
    },
    {
      escapeFormulae: true,
      quotes: true,
      newline: '\r\n',
    }
  )
}

export function downloadDistributionReport(
  records: DistributionHistoryRecord[]
): void {

  if (records.length === 0) {

    throw new Error(
      'There are no distribution records to export.'
    )
  }

  const csv = createDistributionCsv(
    records
  )

  const blob = new Blob(
    ['\uFEFF', csv],
    {
      type: 'text/csv;charset=utf-8;',
    }
  )

  const timestamp = new Date()
    .toISOString()
    .replace(/[:.]/g, '-')

  saveAs(
    blob,
    `certiflow-distribution-report-${timestamp}.csv`
  )
}
