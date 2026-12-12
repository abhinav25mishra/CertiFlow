import Papa from 'papaparse'

import { saveAs } from 'file-saver'

import type {
  ImportPreviewRow,
} from '../types/recipient'

export function createImportErrorCsv(
  rows: ImportPreviewRow[]
): string {

  const invalidRows = rows.filter(
    row => row.status !== 'valid'
  )

  const data = invalidRows.map(row => ({
    'Row Number': row.rowNumber,
    'Recipient Name': row.fullName,
    'Email Address': row.email ?? '',
    'Category': row.categoryName,
    'Status': row.status,
    'Reason': row.errors.join('; '),
  }))

  return Papa.unparse(
    {
      fields: [
        'Row Number',
        'Recipient Name',
        'Email Address',
        'Category',
        'Status',
        'Reason',
      ],

      data,
    },
    {
      escapeFormulae: true,
      newline: '\r\n',
    }
  )
}

export function downloadImportErrorReport(
  rows: ImportPreviewRow[]
): void {

  const csv =
    createImportErrorCsv(rows)

  const blob = new Blob(
    ['\uFEFF', csv],
    {
      type: 'text/csv;charset=utf-8;',
    }
  )

  saveAs(
    blob,
    'certiflow-import-error-report.csv'
  )
}

export function downloadSampleSpreadsheet(): void {

  const data = [
    {
      Name: 'Rahul Sharma',
      Email: 'rahul@example.com',
      Category: 'Participant',
    },
    {
      Name: 'Priya Das',
      Email: 'priya@example.com',
      Category: 'Organizer',
    },
    {
      Name: 'Amit Roy',
      Email: 'amit@example.com',
      Category: 'Guest',
    },
    {
      Name: 'Sneha Singh',
      Email: 'sneha@example.com',
      Category: 'Winner',
    },
  ]

  const csv = Papa.unparse(
    data,
    {
      escapeFormulae: true,
      newline: '\r\n',
    }
  )

  const blob = new Blob(
    ['\uFEFF', csv],
    {
      type: 'text/csv;charset=utf-8;',
    }
  )

  saveAs(
    blob,
    'certiflow-sample-recipients.csv'
  )
}
