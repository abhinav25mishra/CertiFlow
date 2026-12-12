import { describe, expect, it } from 'vitest'

import {
  certificateInputSchema,
  certificateStatusSchema,
  certificateFileSizeSchema,
  generationErrorSchema,
  createCertificatePath,
  createCertificateFilename,
} from '../features/certificates/certificate.schema'

import {
  MAX_CERTIFICATE_FILE_SIZE,
} from '../types/certificate'

const eventId = '11111111-1111-4111-8111-111111111111'
const recipientId = '22222222-2222-4222-8222-222222222222'
const categoryId = '33333333-3333-4333-8333-333333333333'
const templateId = '44444444-4444-4444-8444-444444444444'
const certificateId = '55555555-5555-4555-8555-555555555555'

const validInput = {
  event_id: eventId,
  recipient_id: recipientId,
  category_id: categoryId,
  template_id: templateId,
  recipient_name: 'Test Recipient',
  category_name: 'Participant',
  template_name: 'Participant Certificate',
}

describe('Certificate input validation', () => {
  it('accepts valid certificate data', () => {
    expect(
      certificateInputSchema.safeParse(validInput).success
    ).toBe(true)
  })

  it('rejects invalid event IDs', () => {
    expect(
      certificateInputSchema.safeParse({
        ...validInput,
        event_id: 'invalid',
      }).success
    ).toBe(false)
  })

  it('rejects invalid recipient IDs', () => {
    expect(
      certificateInputSchema.safeParse({
        ...validInput,
        recipient_id: 'invalid',
      }).success
    ).toBe(false)
  })

  it('rejects invalid category IDs', () => {
    expect(
      certificateInputSchema.safeParse({
        ...validInput,
        category_id: 'invalid',
      }).success
    ).toBe(false)
  })

  it('rejects invalid template IDs', () => {
    expect(
      certificateInputSchema.safeParse({
        ...validInput,
        template_id: 'invalid',
      }).success
    ).toBe(false)
  })

  it('rejects empty recipient names', () => {
    expect(
      certificateInputSchema.safeParse({
        ...validInput,
        recipient_name: ' ',
      }).success
    ).toBe(false)
  })

  it('rejects oversized names', () => {
    expect(
      certificateInputSchema.safeParse({
        ...validInput,
        recipient_name: 'A'.repeat(201),
      }).success
    ).toBe(false)
  })

  it('trims names', () => {
    expect(
      certificateInputSchema.parse({
        ...validInput,
        recipient_name: ' Test Recipient ',
      }).recipient_name
    ).toBe('Test Recipient')
  })
})

describe('Certificate statuses', () => {
  it.each([
    'pending',
    'generating',
    'generated',
    'failed',
  ])('accepts status %s', (status) => {
    expect(
      certificateStatusSchema.safeParse(status).success
    ).toBe(true)
  })

  it('rejects unknown status', () => {
    expect(
      certificateStatusSchema.safeParse('unknown').success
    ).toBe(false)
  })
})

describe('Certificate file validation', () => {
  it('accepts valid file size', () => {
    expect(
      certificateFileSizeSchema.safeParse(1024).success
    ).toBe(true)
  })

  it('accepts maximum file size', () => {
    expect(
      certificateFileSizeSchema.safeParse(
        MAX_CERTIFICATE_FILE_SIZE
      ).success
    ).toBe(true)
  })

  it('rejects zero-byte files', () => {
    expect(
      certificateFileSizeSchema.safeParse(0).success
    ).toBe(false)
  })

  it('rejects oversized files', () => {
    expect(
      certificateFileSizeSchema.safeParse(
        MAX_CERTIFICATE_FILE_SIZE + 1
      ).success
    ).toBe(false)
  })

  it('rejects negative file size', () => {
    expect(
      certificateFileSizeSchema.safeParse(-1).success
    ).toBe(false)
  })

  it('rejects fractional file size', () => {
    expect(
      certificateFileSizeSchema.safeParse(10.5).success
    ).toBe(false)
  })
})

describe('Certificate storage paths', () => {
  it('creates the correct private storage path', () => {
    expect(
      createCertificatePath(eventId, certificateId)
    ).toBe(`${eventId}/${certificateId}.pdf`)
  })

  it('rejects invalid event paths', () => {
    expect(() =>
      createCertificatePath('../invalid', certificateId)
    ).toThrow()
  })

  it('rejects invalid certificate paths', () => {
    expect(() =>
      createCertificatePath(eventId, '../invalid')
    ).toThrow()
  })

  it('creates a personalized PDF filename', () => {
    expect(
      createCertificateFilename(
        'Test Recipient',
        certificateId
      )
    ).toBe(
      `Certificate_Test_Recipient_${certificateId}.pdf`
    )
  })

  it('removes dangerous filename separators', () => {
    const name = createCertificateFilename(
      '../Test/Recipient',
      certificateId
    )

    expect(name).not.toContain('/')
  })

  it('handles empty filenames', () => {
    expect(
      createCertificateFilename('', certificateId)
    ).toContain('Certificate_Recipient_')
  })
})

describe('Generation error validation', () => {
  it('accepts a valid error message', () => {
    expect(
      generationErrorSchema.safeParse(
        'PDF generation failed'
      ).success
    ).toBe(true)
  })

  it('rejects empty error messages', () => {
    expect(
      generationErrorSchema.safeParse(' ').success
    ).toBe(false)
  })

  it('rejects oversized error messages', () => {
    expect(
      generationErrorSchema.safeParse(
        'A'.repeat(2001)
      ).success
    ).toBe(false)
  })
})
