import { describe, expect, it } from 'vitest'

import {
  buildDistributionCandidates,
} from '../features/distribution/distribution-eligibility'

import type {
  CertificateEvent,
} from '../types/event'

import type {
  CertificateCategory,
} from '../types/category'

import type {
  GeneratedCertificate,
} from '../types/certificate'

import type {
  Recipient,
} from '../types/recipient'

import type {
  TemplateAssignment,
} from '../types/template'

import type {
  CertificateDistribution,
  DistributionConfig,
} from '../types/distribution'

const event = {
  id: 'event-1',
  name: 'Annual Tech Fest',
  status: 'active',
} as CertificateEvent

const recipient = {
  id: 'recipient-1',
  event_id: event.id,
  category_id: 'category-1',
  full_name: 'Sample Recipient',
  email: 'sample@example.invalid',
} as Recipient

const category = {
  id: 'category-1',
  event_id: event.id,
  name: 'Participant',
} as CertificateCategory

const certificate = {
  id: 'certificate-1',
  event_id: event.id,
  recipient_id: recipient.id,
  recipient_name: recipient.full_name,
  category_id: category.id,
  category_name: category.name,
  template_id: 'template-1',
  status: 'generated',
  revision: 1,
  file_path: 'event-1/certificate-1.pdf',
  file_size: 250000,
} as GeneratedCertificate

const assignment = {
  category_id: category.id,
  template_id: certificate.template_id,
} as TemplateAssignment

const distribution = {
  id: 'distribution-1',
  certificate_id: certificate.id,
  event_id: event.id,
  recipient_id: recipient.id,
  certificate_revision: certificate.revision,
  recipient_email: recipient.email,
  delivery_mode: 'simulation',
  status: 'accepted',
  is_test: true,
  provider_message_id: 'simulation-distribution-1',
  attempt_count: 1,
} as CertificateDistribution

const config: DistributionConfig = {
  mode: 'simulation',
  simulation: true,
  maxPdfSize: 10 * 1024 * 1024,
}

interface TestOptions {
  event?: CertificateEvent
  recipients?: Recipient[]
  certificates?: GeneratedCertificate[]
  categories?: CertificateCategory[]
  assignments?: TemplateAssignment[]
  distributions?: CertificateDistribution[]
  config?: DistributionConfig
}

function candidates(options: TestOptions = {}) {
  return buildDistributionCandidates(
    options.event ?? event,
    options.recipients ?? [recipient],
    options.certificates ?? [certificate],
    options.categories ?? [category],
    options.assignments ?? [assignment],
    options.distributions ?? [],
    options.config ?? config
  )
}

describe('Distribution eligibility', () => {
  it('marks a valid generated certificate as ready', () => {
    const row = candidates()[0]

    expect(row.readiness).toBe('ready')
    expect(row.canSend).toBe(true)
  })

  it('returns an empty list without recipients', () => {
    expect(
      candidates({ recipients: [] })
    ).toEqual([])
  })

  it.each([
    null,
    '',
    '   ',
    'invalid-email',
    'name@',
    'name@example',
    'one@example.com,two@example.com',
  ])('blocks invalid or missing email: %s', email => {
    const row = candidates({
      recipients: [{ ...recipient, email }],
    })[0]

    expect(row.readiness).toBe('missing-email')
    expect(row.canSend).toBe(false)
  })

  it('normalizes email when checking existing history', () => {
    const row = candidates({
      recipients: [{
        ...recipient,
        email: ' SAMPLE@EXAMPLE.INVALID ',
      }],
      distributions: [distribution],
    })[0]

    expect(row.readiness).toBe('simulated')
    expect(row.canSend).toBe(false)
  })

  it('blocks recipients without certificates', () => {
    const row = candidates({
      certificates: [],
    })[0]

    expect(row.readiness).toBe(
      'missing-certificate'
    )
    expect(row.canSend).toBe(false)
  })

  it.each([
    'pending',
    'generating',
    'failed',
  ] as const)(
    'blocks certificate status: %s',
    status => {
      const row = candidates({
        certificates: [{
          ...certificate,
          status,
        }],
      })[0]

      expect(row.readiness).toBe(
        'missing-certificate'
      )
      expect(row.canSend).toBe(false)
    }
  )

  it('blocks a generated certificate without a file', () => {
    const row = candidates({
      certificates: [{
        ...certificate,
        file_path: null,
      }],
    })[0]

    expect(row.readiness).toBe(
      'missing-certificate'
    )
    expect(row.canSend).toBe(false)
  })

  it('blocks a changed recipient name', () => {
    const row = candidates({
      recipients: [{
        ...recipient,
        full_name: 'Updated Recipient',
      }],
    })[0]

    expect(row.readiness).toBe(
      'outdated-certificate'
    )
    expect(row.canSend).toBe(false)
  })

  it('blocks a changed category', () => {
    const row = candidates({
      recipients: [{
        ...recipient,
        category_id: 'category-2',
      }],
      categories: [{
        ...category,
        id: 'category-2',
      }],
    })[0]

    expect(row.readiness).toBe(
      'outdated-certificate'
    )
  })

  it('blocks a renamed category', () => {
    const row = candidates({
      categories: [{
        ...category,
        name: 'Organizer',
      }],
    })[0]

    expect(row.readiness).toBe(
      'outdated-certificate'
    )
  })

  it('blocks a missing category', () => {
    const row = candidates({
      categories: [],
    })[0]

    expect(row.readiness).toBe(
      'outdated-certificate'
    )
  })

  it('blocks a changed template assignment', () => {
    const row = candidates({
      assignments: [{
        ...assignment,
        template_id: 'template-2',
      }],
    })[0]

    expect(row.readiness).toBe(
      'outdated-certificate'
    )
  })

  it('blocks an unassigned category', () => {
    const row = candidates({
      assignments: [],
    })[0]

    expect(row.readiness).toBe(
      'outdated-certificate'
    )
  })

  it('blocks a mismatched certificate event', () => {
    const row = candidates({
      certificates: [{
        ...certificate,
        event_id: 'event-2',
      }],
    })[0]

    expect(row.readiness).toBe(
      'outdated-certificate'
    )
  })

  it('blocks archived events', () => {
    const row = candidates({
      event: {
        ...event,
        status: 'archived',
      },
    })[0]

    expect(row.readiness).toBe('archived')
    expect(row.canSend).toBe(false)
  })

  it('blocks oversized PDF attachments', () => {
    const row = candidates({
      certificates: [{
        ...certificate,
        file_size: config.maxPdfSize + 1,
      }],
    })[0]

    expect(row.readiness).toBe('oversized')
    expect(row.canSend).toBe(false)
  })

  it('accepts the exact attachment size limit', () => {
    const row = candidates({
      certificates: [{
        ...certificate,
        file_size: config.maxPdfSize,
      }],
    })[0]

    expect(row.readiness).toBe('ready')
    expect(row.canSend).toBe(true)
  })

  it('blocks absent file size metadata', () => {
    const row = candidates({
      certificates: [{
        ...certificate,
        file_size: null,
      }],
    })[0]

    expect(row.readiness).toBe('oversized')
  })

  it('prevents duplicate simulations', () => {
    const row = candidates({
      distributions: [distribution],
    })[0]

    expect(row.readiness).toBe('simulated')
    expect(row.canSend).toBe(false)
  })

  it('allows a newly generated revision', () => {
    const row = candidates({
      certificates: [{
        ...certificate,
        revision: 2,
      }],
      distributions: [distribution],
    })[0]

    expect(row.readiness).toBe('ready')
    expect(row.canSend).toBe(true)
  })

  it('recognizes a new recipient email destination', () => {
    const row = candidates({
      recipients: [{
        ...recipient,
        email: 'updated@example.invalid',
      }],
      distributions: [distribution],
    })[0]

    expect(row.readiness).toBe('ready')
  })

  it.each([
    ['sending', 'processing'],
    ['failed', 'failed'],
    ['unknown', 'unknown'],
  ] as const)(
    'blocks automatic processing for %s history',
    (status, readiness) => {
      const row = candidates({
        distributions: [{
          ...distribution,
          status,
        }],
      })[0]

      expect(row.readiness).toBe(readiness)
      expect(row.canSend).toBe(false)
    }
  )

  it('does not confuse live history with simulation history', () => {
    const row = candidates({
      distributions: [{
        ...distribution,
        delivery_mode: 'live',
        is_test: false,
      }],
    })[0]

    expect(row.readiness).toBe('ready')
    expect(row.canSend).toBe(true)
  })

  it('does not enable live delivery before activation', () => {
    const row = candidates({
      config: {
        ...config,
        mode: 'live',
        simulation: false,
      },
    })[0]

    expect(row.canSend).toBe(false)
  })

  it('does not enable actual test emails before activation', () => {
    const row = candidates({
      config: {
        ...config,
        mode: 'test',
        simulation: false,
      },
    })[0]

    expect(row.canSend).toBe(false)
  })

  it('recognizes previously accepted live email', () => {
    const row = candidates({
      config: {
        ...config,
        mode: 'live',
        simulation: false,
      },
      distributions: [{
        ...distribution,
        delivery_mode: 'live',
        is_test: false,
      }],
    })[0]

    expect(row.readiness).toBe('accepted')
    expect(row.canSend).toBe(false)
  })
})
