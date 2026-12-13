import { describe, expect, it } from 'vitest'

import {
  emailTemplateSchema,
  personalizeEmail,
  normalizeEmail,
  isValidDistributionEmail,
  validatePersonalizedEmail,
} from '../features/distribution/email-template'

const variables = {
  name: 'Aarav Sharma',
  event: 'Annual Tech Fest',
  category: 'Participant',
}

describe('Email personalization', () => {

  it('replaces recipient name', () => {
    expect(
      personalizeEmail('Dear {{name}}', variables)
    ).toBe('Dear Aarav Sharma')
  })

  it('replaces event name', () => {
    expect(
      personalizeEmail('{{event}}', variables)
    ).toBe('Annual Tech Fest')
  })

  it('replaces category', () => {
    expect(
      personalizeEmail('{{category}}', variables)
    ).toBe('Participant')
  })

  it('replaces repeated variables', () => {
    expect(
      personalizeEmail('{{name}} {{name}}', variables)
    ).toBe('Aarav Sharma Aarav Sharma')
  })

  it('replaces multiple variables', () => {
    expect(
      personalizeEmail(
        '{{name}} - {{event}} - {{category}}',
        variables
      )
    ).toBe(
      'Aarav Sharma - Annual Tech Fest - Participant'
    )
  })

  it('preserves ordinary text', () => {
    expect(
      personalizeEmail('Thank you', variables)
    ).toBe('Thank you')
  })

  it('preserves unsupported variables', () => {
    expect(
      personalizeEmail('{{unknown}}', variables)
    ).toBe('{{unknown}}')
  })

  it('does not recursively replace inserted text', () => {
    expect(
      personalizeEmail('{{name}}', {
        ...variables,
        name: '{{event}}',
      })
    ).toBe('{{event}}')
  })
})

describe('Email validation', () => {

  it('accepts a valid subject and body', () => {
    expect(
      emailTemplateSchema.safeParse({
        subject: 'Certificate',
        body: 'Thank you',
      }).success
    ).toBe(true)
  })

  it('rejects an empty subject', () => {
    expect(
      emailTemplateSchema.safeParse({
        subject: '',
        body: 'Message',
      }).success
    ).toBe(false)
  })

  it('rejects an empty body', () => {
    expect(
      emailTemplateSchema.safeParse({
        subject: 'Certificate',
        body: '   ',
      }).success
    ).toBe(false)
  })

  it('rejects oversized subject', () => {
    expect(
      emailTemplateSchema.safeParse({
        subject: 'A'.repeat(201),
        body: 'Message',
      }).success
    ).toBe(false)
  })

  it('rejects oversized body', () => {
    expect(
      emailTemplateSchema.safeParse({
        subject: 'Certificate',
        body: 'A'.repeat(10001),
      }).success
    ).toBe(false)
  })

  it('rejects subject line breaks', () => {
    expect(
      emailTemplateSchema.safeParse({
        subject: 'Certificate\nInvalid',
        body: 'Message',
      }).success
    ).toBe(false)
  })

  it('validates personalized length', () => {
    expect(() =>
      validatePersonalizedEmail(
        '{{name}}',
        'Message',
        {
          ...variables,
          name: 'A'.repeat(201),
        }
      )
    ).toThrow()
  })
})

describe('Recipient email validation', () => {

  it('normalizes an email address', () => {
    expect(
      normalizeEmail(' TEST@EXAMPLE.COM ')
    ).toBe('test@example.com')
  })

  it('accepts a valid email', () => {
    expect(
      isValidDistributionEmail('test@example.com')
    ).toBe(true)
  })

  it('rejects missing email', () => {
    expect(
      isValidDistributionEmail(null)
    ).toBe(false)
  })

  it('rejects invalid email', () => {
    expect(
      isValidDistributionEmail('invalid-email')
    ).toBe(false)
  })

  it('rejects multiple destination addresses', () => {
    expect(
      isValidDistributionEmail(
        'a@example.com,b@example.com'
      )
    ).toBe(false)
  })

  it('rejects email containing whitespace', () => {
    expect(
      isValidDistributionEmail('a b@example.com')
    ).toBe(false)
  })

  it('rejects an excessively long email', () => {
    expect(
      isValidDistributionEmail(
        'a'.repeat(250) + '@example.com'
      )
    ).toBe(false)
  })
})
