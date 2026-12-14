import { describe, expect, it } from 'vitest'
import { settingsInputSchema } from '../features/settings/settings.schema'
import { isDistributionEnabled } from '../features/distribution/distribution-eligibility'

const valid = {
  organization_name: 'CertiFlow',
  sender_name: 'Event Committee',
  email_subject: 'Your certificate',
  email_body: 'Dear {{name}}, please find your certificate.',
}

describe('Settings validation', () => {
  it('accepts valid settings', () => {
    expect(settingsInputSchema.safeParse(valid).success).toBe(true)
  })

  it('rejects empty sender name', () => {
    expect(settingsInputSchema.safeParse({
      ...valid, sender_name: '   ',
    }).success).toBe(false)
  })

  it('rejects subject line breaks', () => {
    expect(settingsInputSchema.safeParse({
      ...valid, email_subject: 'Hello\nWorld',
    }).success).toBe(false)
  })

  it('rejects oversized messages', () => {
    expect(settingsInputSchema.safeParse({
      ...valid, email_body: 'a'.repeat(10001),
    }).success).toBe(false)
  })
})

describe('Distribution mode protection', () => {
  const base = { simulation: false, maxPdfSize: 10485760 }

  it('blocks unavailable configuration', () => {
    expect(isDistributionEnabled(null)).toBe(false)
  })

  it('allows simulation', () => {
    expect(isDistributionEnabled({
      ...base, mode: 'simulation', simulation: true,
    })).toBe(true)
  })

  it('blocks unconfigured live mode', () => {
    expect(isDistributionEnabled({
      ...base, mode: 'live',
    })).toBe(false)
  })

  it('allows configured live mode', () => {
    expect(isDistributionEnabled({
      ...base, mode: 'live', providerConfigured: true,
    })).toBe(true)
  })

  it('blocks test mode without a valid destination', () => {
    expect(isDistributionEnabled({
      ...base, mode: 'test', providerConfigured: true,
    })).toBe(false)
  })

  it('allows configured test mode', () => {
    expect(isDistributionEnabled({
      ...base, mode: 'test',
      providerConfigured: true,
      testEmail: 'test@example.com',
    })).toBe(true)
  })
})
