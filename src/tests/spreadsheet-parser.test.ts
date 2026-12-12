import {
  describe,
  expect,
  it,
} from 'vitest'

import {
  getSpreadsheetFileType,
  prepareSpreadsheetData,
  parseCsvText,
  validateSpreadsheetFile,
} from '../utils/spreadsheet-parser'

import {
  detectColumnMapping,
  validateColumnMapping,
} from '../utils/column-mapping'

describe('Spreadsheet parser', () => {

  it('recognizes XLSX files', () => {
    expect(
      getSpreadsheetFileType('test.xlsx')
    ).toBe('xlsx')
  })

  it('recognizes uppercase CSV extension', () => {
    expect(
      getSpreadsheetFileType('test.CSV')
    ).toBe('csv')
  })

  it('rejects unsupported files', () => {
    expect(() =>
      getSpreadsheetFileType('test.exe')
    ).toThrow()
  })

  it('parses normal CSV records', () => {

    const result = parseCsvText(
      'Name,Email,Category\n' +
      'Rahul,rahul@example.com,Participant',
      'sample.csv'
    )

    expect(result.headers).toEqual([
      'Name',
      'Email',
      'Category',
    ])

    expect(result.rows).toHaveLength(1)
  })

  it('supports Unicode names', () => {

    const result = parseCsvText(
      'Name,Category\nঅভিনব মিশ্র,Guest',
      'sample.csv'
    )

    expect(result.rows[0][0])
      .toBe('অভিনব মিশ্র')
  })

  it('supports quoted CSV fields', () => {

    const result = parseCsvText(
      'Name,Category\n"Sharma, Rahul",Guest',
      'sample.csv'
    )

    expect(result.rows[0][0])
      .toBe('Sharma, Rahul')
  })

  it('supports semicolon delimiters', () => {

    const result = parseCsvText(
      'Name;Category\nRahul;Guest',
      'sample.csv'
    )

    expect(result.headers).toEqual([
      'Name',
      'Category',
    ])
  })

  it('supports tab delimiters', () => {

    const result = parseCsvText(
      'Name\tCategory\nRahul\tGuest',
      'sample.csv'
    )

    expect(result.headers).toEqual([
      'Name',
      'Category',
    ])
  })

  it('supports UTF-8 BOM', () => {

    const result = parseCsvText(
      '\uFEFFName,Category\nRahul,Guest',
      'sample.csv'
    )

    expect(result.headers[0])
      .toBe('Name')
  })

  it('ignores blank records', () => {

    const result = prepareSpreadsheetData(
      [
        ['Name', 'Category'],
        ['Rahul', 'Guest'],
        ['', ''],
        ['Priya', 'Organizer'],
      ],
      'sample.xlsx',
      'xlsx'
    )

    expect(result.rows).toHaveLength(2)

    expect(result.rowNumbers)
      .toEqual([2, 4])
  })

  it('rejects empty spreadsheet data', () => {
    expect(() =>
      prepareSpreadsheetData(
        [],
        'sample.xlsx',
        'xlsx'
      )
    ).toThrow()
  })

  it('rejects headers without recipients', () => {
    expect(() =>
      prepareSpreadsheetData(
        [['Name', 'Category']],
        'sample.xlsx',
        'xlsx'
      )
    ).toThrow()
  })

  it('rejects excessive row counts', () => {

    const rows = Array.from(
      { length: 10001 },
      () => ['Rahul', 'Guest']
    )

    expect(() =>
      prepareSpreadsheetData(
        [['Name', 'Category'], ...rows],
        'sample.xlsx',
        'xlsx'
      )
    ).toThrow()
  })

  it('rejects excessive column counts', () => {

    const headers = Array.from(
      { length: 101 },
      (_, index) => `Column ${index}`
    )

    expect(() =>
      prepareSpreadsheetData(
        [headers, headers],
        'sample.xlsx',
        'xlsx'
      )
    ).toThrow()
  })

  it('rejects empty files', () => {

    const file = new File(
      [],
      'empty.csv'
    )

    expect(() =>
      validateSpreadsheetFile(file)
    ).toThrow()
  })

  it('rejects large files', () => {

    const file = new File(
      [new Uint8Array(
        10 * 1024 * 1024 + 1
      )],
      'large.csv'
    )

    expect(() =>
      validateSpreadsheetFile(file)
    ).toThrow()
  })

  it('pads missing trailing cells', () => {

    const result = prepareSpreadsheetData(
      [
        ['Name', 'Category', 'Email'],
        ['Rahul', 'Guest'],
      ],
      'sample.xlsx',
      'xlsx'
    )

    expect(result.rows[0]).toEqual([
      'Rahul',
      'Guest',
      '',
    ])
  })

  it('rejects unexpected extra cells', () => {

    expect(() =>
      prepareSpreadsheetData(
        [
          ['Name', 'Category'],
          ['Rahul', 'Guest', 'Extra'],
        ],
        'sample.xlsx',
        'xlsx'
      )
    ).toThrow()
  })

  it('rejects malformed quoted CSV', () => {

    expect(() =>
      parseCsvText(
        'Name,Category\n"Rahul,Guest',
        'sample.csv'
      )
    ).toThrow()
  })

})

describe('Intelligent column mapping', () => {

  it('detects standard columns', () => {

    expect(
      detectColumnMapping([
        'Name',
        'Email',
        'Category',
      ])
    ).toEqual({
      fullName: 0,
      email: 1,
      category: 2,
    })
  })

  it('detects reordered columns', () => {

    expect(
      detectColumnMapping([
        'Category',
        'Email',
        'Name',
      ])
    ).toEqual({
      fullName: 2,
      email: 1,
      category: 0,
    })
  })

  it('recognizes alternative headers', () => {

    expect(
      detectColumnMapping([
        'Student_Name',
        'Email Address',
        'Role',
      ])
    ).toEqual({
      fullName: 0,
      email: 1,
      category: 2,
    })
  })

  it('supports missing email column', () => {

    expect(
      detectColumnMapping([
        'Name',
        'Category',
      ])
    ).toEqual({
      fullName: 0,
      email: null,
      category: 1,
    })
  })

  it('ignores unrelated headers', () => {

    expect(
      detectColumnMapping([
        'Roll Number',
        'Student Name',
        'Department',
        'Role',
      ])
    ).toEqual({
      fullName: 1,
      email: null,
      category: 3,
    })
  })

  it('does not guess ambiguous columns', () => {

    expect(
      detectColumnMapping([
        'Name',
        'Student Name',
        'Category',
      ]).fullName
    ).toBeNull()
  })

  it('rejects missing name mapping', () => {

    expect(() =>
      validateColumnMapping({
        fullName: null,
        email: null,
        category: 1,
      }, 2)
    ).toThrow()
  })

  it('rejects missing category mapping', () => {

    expect(() =>
      validateColumnMapping({
        fullName: 0,
        email: null,
        category: null,
      }, 2)
    ).toThrow()
  })

  it('rejects duplicate column selection', () => {

    expect(() =>
      validateColumnMapping({
        fullName: 0,
        email: null,
        category: 0,
      }, 2)
    ).toThrow()
  })

  it('rejects out-of-range column selection', () => {

    expect(() =>
      validateColumnMapping({
        fullName: 0,
        email: null,
        category: 5,
      }, 2)
    ).toThrow()
  })

  it('accepts valid manual mapping', () => {

    expect(() =>
      validateColumnMapping({
        fullName: 2,
        email: null,
        category: 0,
      }, 3)
    ).not.toThrow()
  })

})
