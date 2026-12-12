import type {
  ColumnMapping,
} from '../types/recipient'

const aliases = {

  fullName: [
    'name',
    'full name',
    'fullname',
    'recipient',
    'recipient name',
    'student name',
    'participant name',
    'participant full name',
    'member name',
    'attendee name',
    'candidate name',
    'employee name',
    'name of participant',
    'name of student',
  ],

  email: [
    'email',
    'e mail',
    'email address',
    'email id',
    'emailid',
    'mail',
    'mail id',
    'mail address',
    'recipient email',
    'student email',
    'participant email',
  ],

  category: [
    'category',
    'certificate category',
    'recipient category',
    'participation category',
    'role',
    'event role',
    'designation',
    'participant type',
    'recipient type',
    'certificate type',
    'participation type',
    'type',
  ],
}

export function normalizeHeader(
  header: string
): string {

  return header
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function findColumn(
  headers: string[],
  candidates: string[]
): number | null {

  const matches: number[] = []

  headers.forEach((header, index) => {

    if (candidates.includes(header)) {
      matches.push(index)
    }

  })

  // Multiple possible columns require
  // administrator confirmation.

  return matches.length === 1
    ? matches[0]
    : null
}

export function detectColumnMapping(
  headers: string[]
): ColumnMapping {

  const normalized = headers.map(
    normalizeHeader
  )

  return {
    fullName: findColumn(
      normalized,
      aliases.fullName
    ),

    email: findColumn(
      normalized,
      aliases.email
    ),

    category: findColumn(
      normalized,
      aliases.category
    ),
  }
}

export function validateColumnMapping(
  mapping: ColumnMapping,
  columnCount: number
): void {

  if (mapping.fullName === null) {
    throw new Error(
      'Select the recipient name column.'
    )
  }

  if (mapping.category === null) {
    throw new Error(
      'Select the category column.'
    )
  }

  const selected = [
    mapping.fullName,
    mapping.email,
    mapping.category,
  ].filter(
    (value): value is number =>
      value !== null
  )

  if (
    selected.some(
      index =>
        !Number.isInteger(index) ||
        index < 0 ||
        index >= columnCount
    )
  ) {
    throw new Error(
      'Invalid spreadsheet column selection.'
    )
  }

  if (
    new Set(selected).size !==
    selected.length
  ) {
    throw new Error(
      'A spreadsheet column cannot be mapped to multiple fields.'
    )
  }
}
