import Papa from 'papaparse'

import {
  MAX_IMPORT_ROWS,
  MAX_IMPORT_FILE_SIZE,
} from '../types/recipient'

import type {
  SpreadsheetData,
  ImportFileType,
} from '../types/recipient'

export const MAX_IMPORT_COLUMNS = 100

export interface ParsedSpreadsheet
  extends SpreadsheetData {
  rowNumbers: number[]
}

export function getSpreadsheetFileType(
  fileName: string
): ImportFileType {

  const name = fileName.toLowerCase()

  if (name.endsWith('.xlsx')) {
    return 'xlsx'
  }

  if (name.endsWith('.csv')) {
    return 'csv'
  }

  throw new Error(
    'Unsupported file format. Upload an XLSX or CSV file.'
  )
}

export function validateSpreadsheetFile(
  file: File
): ImportFileType {

  const fileType =
    getSpreadsheetFileType(file.name)

  if (file.size === 0) {
    throw new Error(
      'The selected spreadsheet is empty.'
    )
  }

  if (file.size > MAX_IMPORT_FILE_SIZE) {
    throw new Error(
      'Spreadsheet size must not exceed 10 MiB.'
    )
  }

  if (file.name.length > 255) {
    throw new Error(
      'The spreadsheet filename is too long.'
    )
  }

  return fileType
}

function cellToString(
  value: unknown
): string {

  if (
    value === null ||
    value === undefined
  ) {
    return ''
  }

  if (value instanceof Date) {
    return Number.isNaN(value.getTime())
      ? ''
      : value.toISOString()
  }

  return String(value)
    .replace(/^\uFEFF/, '')
    .trim()
}

export function prepareSpreadsheetData(
  matrix: unknown[][],
  fileName: string,
  fileType: ImportFileType
): ParsedSpreadsheet {

  const records = matrix
    .map((row, index) => ({
      rowNumber: index + 1,
      cells: row.map(cellToString),
    }))
    .filter(
      row => row.cells.some(
        cell => cell.length > 0
      )
    )

  if (records.length === 0) {
    throw new Error(
      'The spreadsheet does not contain any data.'
    )
  }

  const headerRecord = records[0]

  const columnCount =
    headerRecord.cells.length

  if (
    columnCount < 2 ||
    columnCount > MAX_IMPORT_COLUMNS
  ) {
    throw new Error(
      'The spreadsheet must contain between 2 and 100 columns.'
    )
  }

  const headers = headerRecord.cells.map(
    (header, index) =>
      header || `Column ${index + 1}`
  )

  const dataRecords = records.slice(1)

  if (dataRecords.length === 0) {
    throw new Error(
      'No recipient records were found below the header row.'
    )
  }

  if (
    dataRecords.length > MAX_IMPORT_ROWS
  ) {
    throw new Error(
      `A maximum of ${MAX_IMPORT_ROWS} recipient rows is allowed per import.`
    )
  }

  const rows = dataRecords.map(record => {

    const extraCells =
      record.cells.slice(columnCount)

    if (
      extraCells.some(
        cell => cell.length > 0
      )
    ) {
      throw new Error(
        `Record ${record.rowNumber} contains data outside the header columns.`
      )
    }

    return Array.from(
      { length: columnCount },
      (_, index) =>
        record.cells[index] ?? ''
    )
  })

  return {
    fileName,
    fileType,
    headers,
    rows,

    rowNumbers: dataRecords.map(
      record => record.rowNumber
    ),
  }
}

export function parseCsvText(
  text: string,
  fileName: string
): ParsedSpreadsheet {

  const cleaned = text.replace(
    /^\uFEFF/,
    ''
  )

  if (!cleaned.trim()) {
    throw new Error(
      'The CSV file does not contain any data.'
    )
  }

  if (cleaned.includes('\0')) {
    throw new Error(
      'Invalid CSV content or unsupported text encoding.'
    )
  }

  const result = Papa.parse<string[]>(
    cleaned,
    {
      header: false,
      dynamicTyping: false,
      skipEmptyLines: false,
      delimitersToGuess: [
        ',',
        ';',
        '\t',
      ],
    }
  )

  if (result.errors.length > 0) {

    const error = result.errors[0]

    throw new Error(
      `CSV parsing failed: ${error.message}`
    )
  }

  return prepareSpreadsheetData(
    result.data,
    fileName,
    'csv'
  )
}

async function parseExcelFile(
  file: File
): Promise<ParsedSpreadsheet> {

  const signature = new Uint8Array(
    await file.slice(0, 4).arrayBuffer()
  )

  const isZip =
    signature[0] === 0x50 &&
    signature[1] === 0x4b &&
    signature[2] === 0x03 &&
    signature[3] === 0x04

  if (!isZip) {
    throw new Error(
      'Invalid XLSX file. The file may be corrupted.'
    )
  }

  let rows: unknown[][]

  try {

    const { readSheet } =
      await import('read-excel-file/browser')

    rows = await readSheet(file)

  } catch {

    throw new Error(
      'Unable to read the Excel file. Make sure it is a valid, unencrypted XLSX spreadsheet.'
    )
  }

  return prepareSpreadsheetData(
    rows,
    file.name,
    'xlsx'
  )
}

export async function parseSpreadsheet(
  file: File
): Promise<ParsedSpreadsheet> {

  const fileType =
    validateSpreadsheetFile(file)

  if (fileType === 'xlsx') {
    return parseExcelFile(file)
  }

  return parseCsvText(
    await file.text(),
    file.name
  )
}
