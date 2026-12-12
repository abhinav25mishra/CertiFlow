import {
  describe,
  expect,
  it,
} from 'vitest'

import {
  validateImport,
  getUnmatchedCategories,
} from '../utils/import-validator'

import type {
  ImportValidationOptions,
} from '../utils/import-validator'

import {
  prepareSpreadsheetData,
} from '../utils/spreadsheet-parser'

import {
  detectColumnMapping,
} from '../utils/column-mapping'

import {
  createImportErrorCsv,
} from '../utils/import-report'

import type {
  CertificateCategory,
} from '../types/category'

import type {
  Recipient,
} from '../types/recipient'

const eventId =
  '11111111-1111-4111-8111-111111111111'

const otherEventId =
  '99999999-9999-4999-8999-999999999999'

const participantId =
  '22222222-2222-4222-8222-222222222222'

const organizerId =
  '33333333-3333-4333-8333-333333333333'

const guestId =
  '44444444-4444-4444-8444-444444444444'

const categories: CertificateCategory[] = [
  {
    id: participantId,
    event_id: eventId,
    name: 'Participant',
    color: '#6366f1',
    description: '',
    created_at: '',
    updated_at: '',
  },
  {
    id: organizerId,
    event_id: eventId,
    name: 'Organizer',
    color: '#2563eb',
    description: '',
    created_at: '',
    updated_at: '',
  },
  {
    id: guestId,
    event_id: eventId,
    name: 'Guest',
    color: '#059669',
    description: '',
    created_at: '',
    updated_at: '',
  },
]

function makeRecipient(
  overrides: Partial<Recipient> = {}
): Recipient {

  return {
    id: '55555555-5555-4555-8555-555555555555',
    event_id: eventId,
    category_id: participantId,
    full_name: 'Rahul Sharma',
    email: 'rahul@example.com',
    import_id: null,
    created_at: '',
    updated_at: '',
    ...overrides,
  }
}

function runValidation(
  data: string[][],
  overrides:
    Partial<ImportValidationOptions> = {}
) {

  const spreadsheet =
    prepareSpreadsheetData(
      [
        ['Name', 'Email', 'Category'],
        ...data,
      ],
      'test.csv',
      'csv'
    )

  return validateImport({
    eventId,
    spreadsheet,

    mapping:
      detectColumnMapping(
        spreadsheet.headers
      ),

    categories,

    existingRecipients: [],

    ...overrides,
  })
}

describe('Recipient import validation', () => {

  it('accepts a valid recipient', () => {

    const result = runValidation([
      [
        'Rahul Sharma',
        'rahul@example.com',
        'Participant',
      ],
    ])

    expect(result.summary.validRows).toBe(1)

    expect(result.rows[0].status)
      .toBe('valid')
  })

  it('matches categories case-insensitively', () => {

    const result = runValidation([
      ['Rahul', '', 'pArTiCiPaNt'],
    ])

    expect(result.rows[0].categoryId)
      .toBe(participantId)
  })

  it('normalizes recipient name and email', () => {

    const result = runValidation([
      [
        ' Rahul   Sharma ',
        ' RAHUL@EXAMPLE.COM ',
        'Participant',
      ],
    ])

    expect(result.validRecipients[0])
      .toMatchObject({
        full_name: 'Rahul Sharma',
        email: 'rahul@example.com',
      })
  })

  it('accepts missing email addresses', () => {

    const result = runValidation([
      ['Rahul', '', 'Guest'],
    ])

    expect(result.summary.validRows).toBe(1)

    expect(result.summary.missingEmails)
      .toBe(1)

    expect(result.validRecipients[0].email)
      .toBeNull()
  })

  it('rejects missing recipient names', () => {

    const result = runValidation([
      ['', 'rahul@example.com', 'Guest'],
    ])

    expect(result.summary.invalidRows)
      .toBe(1)
  })

  it('rejects invalid email addresses', () => {

    const result = runValidation([
      ['Rahul', 'not-an-email', 'Guest'],
    ])

    expect(result.rows[0].status)
      .toBe('invalid')
  })

  it('rejects missing categories', () => {

    const result = runValidation([
      ['Rahul', 'rahul@example.com', ''],
    ])

    expect(result.summary.invalidRows)
      .toBe(1)
  })

  it('detects unknown categories', () => {

    const result = runValidation([
      ['Rahul', '', 'Chief Guest'],
    ])

    expect(result.rows[0].status)
      .toBe('invalid')

    expect(
      getUnmatchedCategories(result.rows)
    ).toEqual(['Chief Guest'])
  })

  it('supports manual category correction', () => {

    const result = runValidation(
      [
        ['Rahul', '', 'Chief Guest'],
      ],
      {
        categoryOverrides: {
          'chief guest': guestId,
        },
      }
    )

    expect(result.summary.validRows)
      .toBe(1)

    expect(result.rows[0].categoryId)
      .toBe(guestId)
  })

  it('detects duplicates in the spreadsheet', () => {

    const result = runValidation([
      [
        'Rahul Sharma',
        'rahul@example.com',
        'Participant',
      ],
      [
        'RAHUL SHARMA',
        'RAHUL@EXAMPLE.COM',
        'participant',
      ],
    ])

    expect(result.summary.validRows)
      .toBe(1)

    expect(result.summary.duplicateRows)
      .toBe(1)
  })

  it('detects existing database duplicates', () => {

    const result = runValidation(
      [
        [
          'Rahul Sharma',
          'rahul@example.com',
          'Participant',
        ],
      ],
      {
        existingRecipients: [
          makeRecipient(),
        ],
      }
    )

    expect(result.rows[0].status)
      .toBe('duplicate')
  })

  it('allows one recipient in different categories', () => {

    const result = runValidation([
      ['Rahul', '', 'Participant'],
      ['Rahul', '', 'Organizer'],
    ])

    expect(result.summary.validRows)
      .toBe(2)
  })

  it('allows matching names with different emails', () => {

    const result = runValidation([
      [
        'Rahul Sharma',
        'first@example.com',
        'Participant',
      ],
      [
        'Rahul Sharma',
        'second@example.com',
        'Participant',
      ],
    ])

    expect(result.summary.validRows)
      .toBe(2)
  })

  it('ignores recipients from other events', () => {

    const result = runValidation(
      [
        [
          'Rahul Sharma',
          'rahul@example.com',
          'Participant',
        ],
      ],
      {
        existingRecipients: [
          makeRecipient({
            event_id: otherEventId,
          }),
        ],
      }
    )

    expect(result.summary.validRows)
      .toBe(1)
  })

  it('rejects a category from another event', () => {

    const result = runValidation(
      [
        ['Rahul', '', 'Guest'],
      ],
      {
        categories: [
          {
            ...categories[2],
            event_id: otherEventId,
          },
        ],
      }
    )

    expect(result.summary.invalidRows)
      .toBe(1)
  })

  it('ensures import summary totals are correct', () => {

    const result = runValidation([
      ['Rahul', '', 'Participant'],
      ['Rahul', '', 'Participant'],
      ['Priya', '', 'Organizer'],
      ['Amit', 'invalid', 'Guest'],
    ])

    expect(result.summary).toEqual({
      totalRows: 4,
      validRows: 2,
      invalidRows: 1,
      duplicateRows: 1,
      missingEmails: 2,
    })

    expect(result.validRecipients)
      .toHaveLength(2)
  })

  it('supports Unicode recipient names', () => {

    const result = runValidation([
      ['অভিনব মিশ্র', '', 'Guest'],
    ])

    expect(result.summary.validRows)
      .toBe(1)
  })

  it('does not automatically choose ambiguous categories', () => {

    const result = runValidation(
      [
        ['Rahul', '', 'Chief Guest'],
      ],
      {
        categories: [
          {
            ...categories[0],
            name: 'Chief Guest',
          },
          {
            ...categories[1],
            name: 'Chief  Guest',
          },
        ],
      }
    )

    expect(result.rows[0].status)
      .toBe('invalid')
  })

  it('rejects an invalid manual category override', () => {

    const result = runValidation(
      [
        ['Rahul', '', 'Chief Guest'],
      ],
      {
        categoryOverrides: {
          'chief guest': otherEventId,
        },
      }
    )

    expect(result.summary.invalidRows)
      .toBe(1)
  })

  it('detects duplicates after category correction', () => {

    const result = runValidation(
      [
        ['Rahul', '', 'Guest'],
        ['Rahul', '', 'Chief Guest'],
      ],
      {
        categoryOverrides: {
          'chief guest': guestId,
        },
      }
    )

    expect(result.summary.validRows)
      .toBe(1)

    expect(result.summary.duplicateRows)
      .toBe(1)
  })

})

describe('Import error reports', () => {

  it('includes invalid recipients in the report', () => {

    const result = runValidation([
      ['Rahul', 'invalid-email', 'Guest'],
    ])

    const csv =
      createImportErrorCsv(result.rows)

    expect(csv)
      .toContain('invalid-email')

    expect(csv)
      .toContain('invalid')
  })

  it('excludes valid recipients from the report', () => {

    const result = runValidation([
      ['Valid Person', '', 'Guest'],
      ['Invalid Person', '', 'Unknown'],
    ])

    const csv =
      createImportErrorCsv(result.rows)

    expect(csv)
      .not.toContain('Valid Person')

    expect(csv)
      .toContain('Invalid Person')
  })

  it('escapes spreadsheet formula prefixes', () => {

    const result = runValidation([
      ['=1+1', '', 'Unknown'],
    ])

    const csv =
      createImportErrorCsv(result.rows)

    expect(csv)
      .toContain("'=1+1")
  })

})
