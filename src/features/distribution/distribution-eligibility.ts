import type { GeneratedCertificate } from '../../types/certificate'
import type { Recipient } from '../../types/recipient'
import type { CertificateCategory } from '../../types/category'
import type { CertificateEvent } from '../../types/event'
import type { TemplateAssignment } from '../../types/template'

import type {
  CertificateDistribution,
  DistributionConfig,
} from '../../types/distribution'

import {
  isValidDistributionEmail,
  normalizeEmail,
} from './email-template'

export type DistributionReadiness =
  | 'ready'
  | 'missing-email'
  | 'missing-certificate'
  | 'outdated-certificate'
  | 'oversized'
  | 'archived'
  | 'simulated'
  | 'accepted'
  | 'failed'
  | 'processing'
  | 'unknown'

export interface DistributionCandidate {
  recipient: Recipient
  certificate: GeneratedCertificate | null
  category: CertificateCategory | null
  distribution: CertificateDistribution | null
  readiness: DistributionReadiness
  canSend: boolean
}

export function isDistributionEnabled(
  config: DistributionConfig | null
): boolean {
  if (!config) return false

  if (config.mode === 'simulation') return true

  if (config.providerConfigured !== true) return false

  if (config.mode === 'test') {
    return isValidDistributionEmail(config.testEmail)
  }

  return config.mode === 'live'
}

export function buildDistributionCandidates(
  event: CertificateEvent,
  recipients: Recipient[],
  certificates: GeneratedCertificate[],
  categories: CertificateCategory[],
  assignments: TemplateAssignment[],
  distributions: CertificateDistribution[],
  config: DistributionConfig
): DistributionCandidate[] {

  const certificateMap = new Map(
    certificates.map(item => [
      item.recipient_id,
      item,
    ])
  )

  const categoryMap = new Map(
    categories.map(item => [item.id, item])
  )

  const assignmentMap = new Map(
    assignments.map(item => [
      item.category_id,
      item.template_id,
    ])
  )

  const distributionMap = new Map(
    distributions
      .filter(item =>
        item.delivery_mode === config.mode
      )
      .map(item => [
        [
          item.certificate_id,
          item.certificate_revision,
          normalizeEmail(item.recipient_email),
        ].join(':'),
        item,
      ])
  )

  return recipients.map(recipient => {

    const certificate =
      certificateMap.get(recipient.id) ?? null

    const category =
      categoryMap.get(recipient.category_id) ?? null

    const distribution = certificate
      ? distributionMap.get(
          [
            certificate.id,
            certificate.revision,
            normalizeEmail(
              config.mode === 'test'
                ? config.testEmail
                : recipient.email
            ),
          ].join(':')
        ) ?? null
      : null

    let readiness: DistributionReadiness

    if (event.status === 'archived') {
      readiness = 'archived'

    } else if (
      !isValidDistributionEmail(recipient.email)
    ) {
      readiness = 'missing-email'

    } else if (
      !certificate ||
      certificate.status !== 'generated' ||
      !certificate.file_path
    ) {
      readiness = 'missing-certificate'

    } else if (
      !category ||
      certificate.event_id !== event.id ||
      certificate.category_id !== recipient.category_id ||
      certificate.recipient_name !== recipient.full_name ||
      certificate.category_name !== category.name ||
      assignmentMap.get(category.id) !==
        certificate.template_id
    ) {
      readiness = 'outdated-certificate'

    } else if (
      !certificate.file_size ||
      certificate.file_size > config.maxPdfSize
    ) {
      readiness = 'oversized'

    } else if (distribution?.status === 'accepted') {
      readiness =
        config.mode === 'simulation'
          ? 'simulated'
          : 'accepted'

    } else if (distribution?.status === 'failed') {
      readiness = 'failed'

    } else if (distribution?.status === 'sending') {
      readiness = 'processing'

    } else if (distribution?.status === 'unknown') {
      readiness = 'unknown'

    } else {
      readiness = 'ready'
    }

    return {
      recipient,
      certificate,
      category,
      distribution,
      readiness,
      canSend:
        isDistributionEnabled(config) &&
        readiness === 'ready',
    }
  })
}
