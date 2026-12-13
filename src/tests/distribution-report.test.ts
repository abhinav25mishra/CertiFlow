import {
  describe,
  expect,
  it,
} from 'vitest'

import Papa from 'papaparse'

import {
  createDistributionCsv,
  escapeReportCell,
  downloadDistributionReport,
} from '../utils/distribution-report'

import {
  createHistoryRecord,
  createHistoryRecords,
} from './fixtures/distribution-history'

describe('CSV formula escaping', () => {

  it.each([
    '=1+1',
    '+1+1',
    '-1+1',
    '@SUM(1,2)',
    '\t=1+1',
    '\r=1+1',
    '\n=1+1',
    '  =1+1',
    '\uFEFF=1+1',
    '＝1+1',
    '＋1+1',
    '－1+1',
    '＠SUM(1,2)',
  ])('escapes unsafe cell: %s', value => {

    expect(
      escapeReportCell(value)
    ).toBe(`'${value}`)
  })

  it('preserves ordinary recipient names', () => {

    expect(
      escapeReportCell('Rahul Sharma')
    ).toBe('Rahul Sharma')
  })

  it('preserves ordinary email addresses', () => {

    expect(
      escapeReportCell('rahul@example.com')
    ).toBe('rahul@example.com')
  })

  it('preserves empty values', () => {

    expect(
      escapeReportCell('')
    ).toBe('')
  })

  it('preserves ordinary Unicode text', () => {

    expect(
      escapeReportCell('अभिनव मिश्रा')
    ).toBe('अभिनव मिश्रा')
  })
})

describe('Distribution CSV report', () => {

  function parseCsv(csv: string) {

    return Papa.parse<Record<string, string>>(
      csv,
      {
        header: true,
        skipEmptyLines: true,
      }
    )
  }

  it('contains all 16 expected report columns', () => {

    const result = parseCsv(
      createDistributionCsv([
        createHistoryRecord(),
      ])
    )

    expect(result.meta.fields)
      .toHaveLength(16)
  })

  it('exports recipient names correctly', () => {

    const result = parseCsv(
      createDistributionCsv([
        createHistoryRecord(),
      ])
    )

    expect(
      result.data[0]['Recipient Name']
    ).toBe('Rahul Sharma')
  })

  it('exports recipient email correctly', () => {

    const result = parseCsv(
      createDistributionCsv([
        createHistoryRecord(),
      ])
    )

    expect(
      result.data[0]['Recipient Email']
    ).toBe('rahul@example.com')
  })

  it('exports event names correctly', () => {

    const result = parseCsv(
      createDistributionCsv([
        createHistoryRecord(),
      ])
    )

    expect(
      result.data[0]['Event Name']
    ).toBe('Annual Tech Fest')
  })

  it('exports certificate revisions', () => {

    const result = parseCsv(
      createDistributionCsv([
        createHistoryRecord({
          certificate_revision: 3,
        }),
      ])
    )

    expect(
      result.data[0]['Certificate Revision']
    ).toBe('3')
  })

  it('exports simulation status correctly', () => {

    const result = parseCsv(
      createDistributionCsv([
        createHistoryRecord(),
      ])
    )

    expect(
      result.data[0]['Status']
    ).toBe('Simulated')
  })

  it('exports live provider acceptance correctly', () => {

    const result = parseCsv(
      createDistributionCsv([
        createHistoryRecord({
          delivery_mode: 'live',
        }),
      ])
    )

    expect(
      result.data[0]['Status']
    ).toBe('Provider accepted')
  })

  it('excludes the email body', () => {

    const record = createHistoryRecord()

    const csv = createDistributionCsv([record])

    expect(csv).not.toContain(record.email_body)
  })

  it('excludes the certificate storage path', () => {

    const record = createHistoryRecord()

    const csv = createDistributionCsv([record])

    expect(csv).not.toContain(
      record.certificate_file_path
    )
  })

  it('escapes formulas in recipient names', () => {

    const result = parseCsv(
      createDistributionCsv([
        createHistoryRecord({
          recipient_name: '=1+1',
        }),
      ])
    )

    expect(
      result.data[0]['Recipient Name']
    ).toBe("'=1+1")
  })

  it('escapes formulas in email subjects', () => {

    const result = parseCsv(
      createDistributionCsv([
        createHistoryRecord({
          email_subject: '@SUM(1,2)',
        }),
      ])
    )

    expect(
      result.data[0]['Email Subject']
    ).toBe("'@SUM(1,2)")
  })

  it('preserves comma-separated text within cells', () => {

    const result = parseCsv(
      createDistributionCsv([
        createHistoryRecord({
          recipient_name: 'Sharma, Rahul',
        }),
      ])
    )

    expect(
      result.data[0]['Recipient Name']
    ).toBe('Sharma, Rahul')
  })

  it('preserves quotation marks within cells', () => {

    const result = parseCsv(
      createDistributionCsv([
        createHistoryRecord({
          eventName: 'Annual "Tech" Fest',
        }),
      ])
    )

    expect(
      result.data[0]['Event Name']
    ).toBe('Annual "Tech" Fest')
  })

  it('preserves multiline error messages', () => {

    const result = parseCsv(
      createDistributionCsv([
        createHistoryRecord({
          error_message: 'Error one\nError two',
        }),
      ])
    )

    expect(
      result.data[0]['Error Message']
    ).toBe('Error one\nError two')
  })

  it('keeps separator injection inside one cell', () => {

    const result = parseCsv(
      createDistributionCsv([
        createHistoryRecord({
          recipient_name: 'Test","=1+1',
        }),
      ])
    )

    expect(result.errors).toEqual([])
    expect(result.data).toHaveLength(1)

    expect(
      Object.keys(result.data[0])
    ).toHaveLength(16)
  })

  it('exports every filtered record across pages', () => {

    const result = parseCsv(
      createDistributionCsv(
        createHistoryRecords(35)
      )
    )

    expect(result.data).toHaveLength(35)
  })

  it('generates a valid 1000-record report', () => {

    const result = parseCsv(
      createDistributionCsv(
        createHistoryRecords(1000)
      )
    )

    expect(result.errors).toEqual([])
    expect(result.data).toHaveLength(1000)
  })

  it('handles an empty CSV dataset', () => {

    const result = parseCsv(
      createDistributionCsv([])
    )

    expect(result.data).toHaveLength(0)
    expect(result.meta.fields).toHaveLength(16)
  })

  it('rejects empty report downloads', () => {

    expect(
      () => downloadDistributionReport([])
    ).toThrow(
      'There are no distribution records to export.'
    )
  })

  it('uses CRLF record separators', () => {

    const csv = createDistributionCsv([
      createHistoryRecord(),
      createHistoryRecord(),
    ])

    expect(csv).toContain('\r\n')
  })
})
