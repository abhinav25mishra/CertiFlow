import { describe, expect, it } from 'vitest'

import {
  matchCertificateCandidates,
  calculateCertificateStatistics,
} from '../utils/template-matching'

import {
  DEFAULT_TEMPLATE_SETTINGS,
} from '../types/template'

import type {
  CertificateTemplate,
  TemplateAssignment,
} from '../types/template'

import type {
  CertificateCategory,
} from '../types/category'

import type {
  Recipient,
} from '../types/recipient'

import type {
  GeneratedCertificate,
  CertificateStatus,
} from '../types/certificate'

const timestamp = '2026-12-12T00:00:00.000Z'

const recipient: Recipient = {
  id: 'recipient-1',
  event_id: 'event-1',
  category_id: 'category-1',
  full_name: 'Test Recipient',
  email: 'test@example.com',
  import_id: null,
  created_at: timestamp,
  updated_at: timestamp,
}

const category: CertificateCategory = {
  id: 'category-1',
  event_id: 'event-1',
  name: 'Participant',
  description: '',
  color: '#4f39ed',
  created_at: timestamp,
  updated_at: timestamp,
}

const template: CertificateTemplate = {
  ...DEFAULT_TEMPLATE_SETTINGS,
  id: 'template-1',
  name: 'Participant Certificate',
  description: '',
  file_path: 'test/certificate.pdf',
  original_filename: 'certificate.pdf',
  file_type: 'application/pdf',
  file_size: 1024,
  width: 842,
  height: 595,
  created_at: timestamp,
  updated_at: timestamp,
}

const assignment: TemplateAssignment = {
  category_id: category.id,
  template_id: template.id,
  assigned_at: timestamp,
}

function certificateWithStatus(
  status: CertificateStatus
): GeneratedCertificate {
  return {
    id: 'certificate-1',
    revision: 1,
    event_id: recipient.event_id,
    recipient_id: recipient.id,
    category_id: category.id,
    template_id: template.id,
    recipient_name: recipient.full_name,
    category_name: category.name,
    template_name: template.name,
    status,
    file_path:
      status === 'generated'
        ? 'event-1/certificate-1.pdf'
        : null,
    file_size:
      status === 'generated' ? 1024 : null,
    generated_at:
      status === 'generated' ? timestamp : null,
    error_message:
      status === 'failed'
        ? 'Simulated error'
        : null,
    created_at: timestamp,
    updated_at: timestamp,
  }
}

function match(
  certificates: GeneratedCertificate[] = [],
  assignments: TemplateAssignment[] = [assignment],
  categories: CertificateCategory[] = [category],
  templates: CertificateTemplate[] = [template]
) {
  return matchCertificateCandidates(
    [recipient],
    categories,
    templates,
    assignments,
    certificates
  )[0]
}

describe('Automatic template matching', () => {
  it('matches the correct assigned template', () => {
    expect(match().template?.id).toBe(template.id)
  })

  it('matches the recipient category', () => {
    expect(match().category?.id).toBe(category.id)
  })

  it('marks a valid recipient as ready', () => {
    expect(match().readiness).toBe('ready')
    expect(match().canGenerate).toBe(true)
  })

  it('detects missing template assignments', () => {
    expect(match([], []).readiness)
      .toBe('missing-template')
  })

  it('blocks generation without a template', () => {
    expect(match([], []).canGenerate).toBe(false)
  })

  it('detects missing template records', () => {
    expect(match([], [assignment], [category], [])
      .readiness).toBe('missing-template')
  })

  it('detects missing categories', () => {
    expect(match([], [assignment], []).readiness)
      .toBe('missing-category')
  })

  it('rejects categories belonging to another event', () => {
    expect(
      match([], [assignment], [{
        ...category,
        event_id: 'event-2',
      }]).canGenerate
    ).toBe(false)
  })

  it('does not match an unrelated assignment', () => {
    expect(
      match([], [{
        ...assignment,
        category_id: 'other-category',
      }]).readiness
    ).toBe('missing-template')
  })

  it('allows pending certificates to generate', () => {
    expect(
      match([certificateWithStatus('pending')])
        .canGenerate
    ).toBe(true)
  })

  it('allows failed certificates to retry', () => {
    expect(
      match([certificateWithStatus('failed')])
        .canGenerate
    ).toBe(true)
  })

  it('blocks duplicate generated certificates', () => {
    expect(
      match([certificateWithStatus('generated')])
        .canGenerate
    ).toBe(false)
  })

  it('blocks certificates that are generating', () => {
    expect(
      match([certificateWithStatus('generating')])
        .canGenerate
    ).toBe(false)
  })

  it('preserves generated status if assignment is removed', () => {
    expect(
      match(
        [certificateWithStatus('generated')],
        []
      ).readiness
    ).toBe('generated')
  })

  it('blocks retries when a template is removed', () => {
    expect(
      match(
        [certificateWithStatus('failed')],
        []
      ).canGenerate
    ).toBe(false)
  })

  it('returns no candidates for an empty recipient list', () => {
    expect(
      matchCertificateCandidates(
        [],
        [category],
        [template],
        [assignment],
        []
      )
    ).toEqual([])
  })
})

describe('Certificate statistics', () => {
  it('calculates total recipients', () => {
    expect(
      calculateCertificateStatistics([match()])
        .totalRecipients
    ).toBe(1)
  })

  it('calculates ready recipients', () => {
    expect(
      calculateCertificateStatistics([match()])
        .readyRecipients
    ).toBe(1)
  })

  it('calculates missing templates', () => {
    expect(
      calculateCertificateStatistics([match([], [])])
        .missingTemplates
    ).toBe(1)
  })

  it.each([
    'pending',
    'generating',
    'generated',
    'failed',
  ] as const)('calculates %s certificates', (status) => {
    expect(
      calculateCertificateStatistics([
        match([certificateWithStatus(status)]),
      ])[status]
    ).toBe(1)
  })

  it('returns zero totals for an empty list', () => {
    expect(
      calculateCertificateStatistics([])
    ).toEqual({
      totalRecipients: 0,
      readyRecipients: 0,
      missingTemplates: 0,
      pending: 0,
      generating: 0,
      generated: 0,
      failed: 0,
    })
  })
})
