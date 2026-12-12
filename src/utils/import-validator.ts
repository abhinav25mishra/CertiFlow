import {
  recipientInputSchema,
  recipientNameSchema,
  recipientEmailSchema,
  normalizeRecipientName,
  normalizeRecipientEmail,
  normalizeCategoryName,
  createRecipientIdentity,
} from '../features/recipients/recipient.schema'

import {
  validateColumnMapping,
} from './column-mapping'

import type {
  ParsedSpreadsheet,
} from './spreadsheet-parser'

import type {
  CertificateCategory,
} from '../types/category'

import type {
  Recipient,
  RecipientInput,
  ColumnMapping,
  ImportPreviewRow,
  ImportSummary,
} from '../types/recipient'

export interface ImportValidationResult {
  rows: ImportPreviewRow[]
  summary: ImportSummary
  validRecipients: RecipientInput[]
}

export interface ImportValidationOptions {
  eventId: string
  spreadsheet: ParsedSpreadsheet
  mapping: ColumnMapping
  categories: CertificateCategory[]
  existingRecipients: Recipient[]
  categoryOverrides?: Record<string, string>
}

export function validateImport(
  options: ImportValidationOptions
): ImportValidationResult {

  const {
    eventId,
    spreadsheet,
    mapping,
    categories,
    existingRecipients,
    categoryOverrides = {},
  } = options

  validateColumnMapping(
    mapping,
    spreadsheet.headers.length
  )

  const eventCategories = categories.filter(
    category =>
      category.event_id === eventId
  )

  const categoryById = new Map(
    eventCategories.map(category => [
      category.id,
      category,
    ])
  )

  const categoriesByName =
    new Map<string, CertificateCategory[]>()

  for (const category of eventCategories) {

    const key = normalizeCategoryName(
      category.name
    )

    const matches =
      categoriesByName.get(key) ?? []

    matches.push(category)

    categoriesByName.set(key, matches)
  }

  const existingIdentities = new Set(
    existingRecipients

      .filter(
        recipient =>
          recipient.event_id === eventId
      )

      .map(
        recipient =>
          createRecipientIdentity(
            recipient.category_id,
            recipient.full_name,
            recipient.email
          )
      )
  )

  const spreadsheetIdentities =
    new Set<string>()

  const rows: ImportPreviewRow[] = []

  const validRecipients: RecipientInput[] = []

  const summary: ImportSummary = {
    totalRows: spreadsheet.rows.length,
    validRows: 0,
    invalidRows: 0,
    duplicateRows: 0,
    missingEmails: 0,
  }

  for (
    let index = 0;
    index < spreadsheet.rows.length;
    index++
  ) {

    const cells = spreadsheet.rows[index]

    const rawName =
      cells[mapping.fullName!] ?? ''

    const rawEmail =
      mapping.email !== null
        ? cells[mapping.email] ?? ''
        : ''

    const rawCategory =
      cells[mapping.category!] ?? ''

    const fullName =
      normalizeRecipientName(rawName)

    const email =
      normalizeRecipientEmail(rawEmail)

    const categoryName =
      rawCategory.trim()

    const categoryKey =
      normalizeCategoryName(categoryName)

    const errors: string[] = []

    let matchedCategory:
      CertificateCategory | null = null

    // Validate recipient name.

    const nameResult =
      recipientNameSchema.safeParse(rawName)

    if (!nameResult.success) {

      errors.push(
        nameResult.error.issues[0]?.message ??
          'Invalid recipient name.'
      )
    }

    // Validate email address.

    const emailResult =
      recipientEmailSchema.safeParse(rawEmail)

    if (!emailResult.success) {

      errors.push(
        emailResult.error.issues[0]?.message ??
          'Invalid email address.'
      )
    }

    // Match category.

    if (!categoryKey) {

      errors.push(
        'Recipient category is required.'
      )

    } else if (
      Object.prototype.hasOwnProperty.call(
        categoryOverrides,
        categoryKey
      )
    ) {

      matchedCategory =
        categoryById.get(
          categoryOverrides[categoryKey]
        ) ?? null

      if (!matchedCategory) {

        errors.push(
          'Selected category is no longer available.'
        )
      }

    } else {

      const matches =
        categoriesByName.get(categoryKey) ?? []

      if (matches.length === 1) {

        matchedCategory = matches[0]

      } else if (matches.length > 1) {

        errors.push(
          `Multiple categories match "${categoryName}". Select the correct category manually.`
        )

      } else {

        errors.push(
          `Unknown category: "${categoryName}".`
        )
      }
    }

    const previewRow: ImportPreviewRow = {
      rowNumber:
        spreadsheet.rowNumbers[index] ??
        index + 2,

      fullName,
      email,
      categoryName,

      categoryId:
        matchedCategory?.id ?? null,

      status: 'valid',

      errors,
    }

    // Invalid rows are not submitted for import.

    if (
      errors.length > 0 ||
      !matchedCategory
    ) {

      previewRow.status = 'invalid'

      summary.invalidRows++

      rows.push(previewRow)

      continue
    }

    const validated =
      recipientInputSchema.safeParse({
        event_id: eventId,
        category_id: matchedCategory.id,
        full_name: fullName,
        email,
      })

    if (!validated.success) {

      previewRow.status = 'invalid'

      previewRow.errors.push(
        ...validated.error.issues.map(
          issue => issue.message
        )
      )

      summary.invalidRows++

      rows.push(previewRow)

      continue
    }

    // Detect duplicates.

    const identity =
      createRecipientIdentity(
        matchedCategory.id,
        fullName,
        email
      )

    if (existingIdentities.has(identity)) {

      previewRow.status = 'duplicate'

      previewRow.errors.push(
        'This recipient already exists in the database.'
      )

      summary.duplicateRows++

    } else if (
      spreadsheetIdentities.has(identity)
    ) {

      previewRow.status = 'duplicate'

      previewRow.errors.push(
        'Duplicate recipient within the uploaded spreadsheet.'
      )

      summary.duplicateRows++

    } else {

      spreadsheetIdentities.add(identity)

      validRecipients.push(validated.data)

      summary.validRows++

      if (!email) {

        summary.missingEmails++
      }
    }

    rows.push(previewRow)
  }

  return {
    rows,
    summary,
    validRecipients,
  }
}

export function getUnmatchedCategories(
  rows: ImportPreviewRow[]
): string[] {

  const unmatched =
    new Map<string, string>()

  for (const row of rows) {

    if (
      row.categoryId === null &&
      row.categoryName.trim()
    ) {

      const key = normalizeCategoryName(
        row.categoryName
      )

      if (!unmatched.has(key)) {

        unmatched.set(
          key,
          row.categoryName
        )
      }
    }
  }

  return [...unmatched.values()]
    .sort(
      (a, b) => a.localeCompare(b)
    )
}
