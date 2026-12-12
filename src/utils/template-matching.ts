import type {
  Recipient,
} from '../types/recipient'

import type {
  CertificateCategory,
} from '../types/category'

import type {
  CertificateTemplate,
  TemplateAssignment,
} from '../types/template'

import type {
  GeneratedCertificate,
  CertificateStatistics,
} from '../types/certificate'

export type GenerationReadiness =
  | 'ready'
  | 'missing-category'
  | 'missing-template'
  | 'pending'
  | 'generating'
  | 'generated'
  | 'failed'

export interface CertificateCandidate {
  recipient: Recipient
  category: CertificateCategory | null
  template: CertificateTemplate | null
  certificate: GeneratedCertificate | null
  readiness: GenerationReadiness
  canGenerate: boolean
}

export function matchCertificateCandidates(
  recipients: Recipient[],
  categories: CertificateCategory[],
  templates: CertificateTemplate[],
  assignments: TemplateAssignment[],
  certificates: GeneratedCertificate[]
): CertificateCandidate[] {
  const categoryMap = new Map(
    categories.map((category) => [
      category.id,
      category,
    ])
  )

  const templateMap = new Map(
    templates.map((template) => [
      template.id,
      template,
    ])
  )

  const assignmentMap = new Map(
    assignments.map((assignment) => [
      assignment.category_id,
      assignment.template_id,
    ])
  )

  const certificateMap = new Map(
    certificates.map((certificate) => [
      certificate.recipient_id,
      certificate,
    ])
  )

  return recipients.map((recipient) => {
    const matchedCategory = categoryMap.get(
      recipient.category_id
    )

    const category =
      matchedCategory?.event_id === recipient.event_id
        ? matchedCategory
        : null

    const templateId = category
      ? assignmentMap.get(category.id)
      : undefined

    const template = templateId
      ? templateMap.get(templateId) || null
      : null

    const matchedCertificate = certificateMap.get(
      recipient.id
    )

    const certificate =
      matchedCertificate?.event_id === recipient.event_id
        ? matchedCertificate
        : null

    let readiness: GenerationReadiness

    if (certificate?.status === 'generated') {
      readiness = 'generated'
    } else if (certificate?.status === 'generating') {
      readiness = 'generating'
    } else if (!category) {
      readiness = 'missing-category'
    } else if (!template) {
      readiness = 'missing-template'
    } else if (certificate?.status === 'failed') {
      readiness = 'failed'
    } else if (certificate?.status === 'pending') {
      readiness = 'pending'
    } else {
      readiness = 'ready'
    }

    const canGenerate =
      readiness === 'ready' ||
      readiness === 'pending' ||
      readiness === 'failed'

    return {
      recipient,
      category,
      template,
      certificate,
      readiness,
      canGenerate,
    }
  })
}

export function calculateCertificateStatistics(
  candidates: CertificateCandidate[]
): CertificateStatistics {
  return {
    totalRecipients: candidates.length,

    readyRecipients: candidates.filter(
      (candidate) => candidate.canGenerate
    ).length,

    missingTemplates: candidates.filter(
      (candidate) =>
        candidate.readiness === 'missing-template' ||
        candidate.readiness === 'missing-category'
    ).length,

    pending: candidates.filter(
      (candidate) =>
        candidate.certificate?.status === 'pending'
    ).length,

    generating: candidates.filter(
      (candidate) =>
        candidate.certificate?.status === 'generating'
    ).length,

    generated: candidates.filter(
      (candidate) =>
        candidate.certificate?.status === 'generated'
    ).length,

    failed: candidates.filter(
      (candidate) =>
        candidate.certificate?.status === 'failed'
    ).length,
  }
}
