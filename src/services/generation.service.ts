import { supabase } from '../lib/supabase'

import {
  CERTIFICATE_STORAGE_BUCKET,
} from '../types/certificate'

import {
  getEvent,
} from './event.service'

import {
  getCategories,
} from './category.service'

import {
  getRecipient,
  getRecipients,
} from './recipient.service'

import {
  getTemplate,
  getTemplates,
  getTemplateAssignments,
  downloadTemplate,
} from './template.service'

import {
  getCertificates,
  getCertificateByRecipient,
  ensureCertificateRecord,
  claimCertificate,
  uploadGeneratedCertificate,
  completeCertificate,
  failCertificate,
} from './certificate.service'

import {
  generateCertificate,
} from '../utils/certificate-engine'

import {
  matchCertificateCandidates,
} from '../utils/template-matching'

import type {
  CertificateCandidate,
} from '../utils/template-matching'

import {
  certificateFileSizeSchema,
} from '../features/certificates/certificate.schema'

import {
  CERTIFICATE_BATCH_SIZE,
} from '../types/certificate'

import type {
  CertificateInput,
  CertificateBatchProgress,
  CertificateBatchResult,
} from '../types/certificate'

export async function getCertificateCandidates(
  eventId: string
): Promise<CertificateCandidate[]> {
  const [
    recipients,
    categories,
    templates,
    certificates,
  ] = await Promise.all([
    getRecipients(eventId),
    getCategories(eventId),
    getTemplates(),
    getCertificates(eventId),
  ])

  const assignments = await getTemplateAssignments(
    categories.map((category) => category.id)
  )

  return matchCertificateCandidates(
    recipients,
    categories,
    templates,
    assignments,
    certificates
  )
}

async function resolveRecipientTemplate(
  eventId: string,
  recipientId: string
) {
  const [event, recipient, categories] =
    await Promise.all([
      getEvent(eventId),
      getRecipient(recipientId),
      getCategories(eventId),
    ])

  if (event.status === 'archived') {
    throw new Error(
      'Certificates cannot be generated for archived events.'
    )
  }

  if (recipient.event_id !== eventId) {
    throw new Error(
      'Recipient does not belong to this event.'
    )
  }

  const category = categories.find(
    (item) => item.id === recipient.category_id
  )

  if (!category) {
    throw new Error('Recipient category is unavailable.')
  }

  const assignments = await getTemplateAssignments([
    category.id,
  ])

  const assignment = assignments.find(
    (item) => item.category_id === category.id
  )

  if (!assignment) {
    throw new Error(
      `No certificate template assigned to ${category.name}.`
    )
  }

  const template = await getTemplate(
    assignment.template_id
  )

  return {
    recipient,
    category,
    template,
  }
}

export async function previewRecipientCertificate(
  eventId: string,
  recipientId: string
): Promise<Blob> {
  const { recipient, template } =
    await resolveRecipientTemplate(
      eventId,
      recipientId
    )

  const templateBlob = await downloadTemplate(
    template
  )

  const result = await generateCertificate(
    template,
    templateBlob,
    recipient.full_name
  )

  certificateFileSizeSchema.parse(
    result.blob.size
  )

  return result.blob
}

export async function generateRecipientCertificate(
  eventId: string,
  recipientId: string
): Promise<CertificateBatchResult> {
  let recipientName = 'Unknown recipient'
  let certificateId: string | null = null

  try {
    const recipient = await getRecipient(recipientId)

    recipientName = recipient.full_name

    if (recipient.event_id !== eventId) {
      throw new Error(
        'Recipient does not belong to this event.'
      )
    }

    const existing =
      await getCertificateByRecipient(recipientId)

    if (existing?.status === 'generated') {
      return {
        recipientId,
        recipientName,
        certificateId: existing.id,
        status: 'skipped',
        error: 'Certificate already generated.',
      }
    }

    if (existing?.status === 'generating') {
      return {
        recipientId,
        recipientName,
        certificateId: existing.id,
        status: 'skipped',
        error:
          'Generation is already running or requires recovery.',
      }
    }

    const resolved = await resolveRecipientTemplate(
      eventId,
      recipientId
    )

    recipientName = resolved.recipient.full_name

    const input: CertificateInput = {
      event_id: eventId,
      recipient_id: recipientId,
      category_id: resolved.category.id,
      template_id: resolved.template.id,
      recipient_name: recipientName,
      category_name: resolved.category.name,
      template_name: resolved.template.name,
    }

    const record = await ensureCertificateRecord(input)

    certificateId = record.id

    const claimed = await claimCertificate(
      record.id,
      input
    )

    if (!claimed) {
      return {
        recipientId,
        recipientName,
        certificateId,
        status: 'skipped',
        error: 'Certificate was claimed by another operation.',
      }
    }

    let blob: Blob

    try {
      const templateBlob = await downloadTemplate(
        resolved.template
      )

      const result = await generateCertificate(
        resolved.template,
        templateBlob,
        claimed.recipient_name
      )

      blob = result.blob

      certificateFileSizeSchema.parse(blob.size)

      if (blob.type !== 'application/pdf') {
        throw new Error('Invalid generated PDF.')
      }
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to generate certificate PDF.'

      await failCertificate(claimed, message)

      return {
        recipientId,
        recipientName,
        certificateId,
        status: 'failed',
        error: message,
      }
    }

    // Do not automatically overwrite or delete a PDF
    // if the outcome of an upload is uncertain.

    await uploadGeneratedCertificate(
      claimed,
      blob
    )

    await completeCertificate(
      claimed,
      blob.size
    )

    return {
      recipientId,
      recipientName,
      certificateId,
      status: 'generated',
    }
  } catch (err) {
    return {
      recipientId,
      recipientName,
      certificateId,
      status: 'failed',
      error:
        err instanceof Error
          ? err.message
          : 'Certificate generation failed.',
    }
  }
}

export async function generateCertificateBatch(
  eventId: string,
  recipientIds: string[],
  onProgress?: (
    progress: CertificateBatchProgress
  ) => void,
  signal?: AbortSignal
): Promise<CertificateBatchResult[]> {
  const ids = Array.from(new Set(recipientIds))

  if (ids.length === 0) {
    throw new Error('Select at least one recipient.')
  }

  if (ids.length > CERTIFICATE_BATCH_SIZE) {
    throw new Error(
      `Generate a maximum of ${CERTIFICATE_BATCH_SIZE} certificates per batch.`
    )
  }

  const results: CertificateBatchResult[] = []

  const progress: CertificateBatchProgress = {
    total: ids.length,
    processed: 0,
    generated: 0,
    failed: 0,
    skipped: 0,
    currentRecipient: null,
  }

  onProgress?.({ ...progress })

  for (const recipientId of ids) {
    if (signal?.aborted) break

    progress.currentRecipient = recipientId

    onProgress?.({ ...progress })

    const result =
      await generateRecipientCertificate(
        eventId,
        recipientId
      )

    results.push(result)

    progress.processed += 1
    progress[result.status] += 1

    onProgress?.({ ...progress })

    // Yield to the browser between certificates.
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 0)
    })
  }

  progress.currentRecipient = null

  onProgress?.({ ...progress })

  return results
}

export async function regenerateCertificate(
  eventId: string,
  recipientId: string
): Promise<void> {
  const existing =
    await getCertificateByRecipient(recipientId)

  if (
    !existing ||
    existing.status !== 'generated' ||
    existing.event_id !== eventId
  ) {
    throw new Error(
      'A generated certificate is required for regeneration.'
    )
  }

  const resolved =
    await resolveRecipientTemplate(
      eventId,
      recipientId
    )

  const templateBlob = await downloadTemplate(
    resolved.template
  )

  const result = await generateCertificate(
    resolved.template,
    templateBlob,
    resolved.recipient.full_name
  )

  certificateFileSizeSchema.parse(
    result.blob.size
  )

  if (result.blob.type !== 'application/pdf') {
    throw new Error('Invalid regenerated PDF.')
  }

  const versionId = crypto.randomUUID()

  const versionPath =
    `${eventId}/${existing.id}/${versionId}.pdf`

  const { error: uploadError } =
    await supabase
      .storage
      .from(CERTIFICATE_STORAGE_BUCKET)
      .upload(versionPath, result.blob, {
        contentType: 'application/pdf',
        cacheControl: '0',
        upsert: false,
      })

  if (uploadError) {
    throw new Error(
      'Replacement upload could not be confirmed. ' +
      'The existing certificate has been preserved.'
    )
  }

  const { data, error } = await supabase
    .from('certificates')
    .update({
      category_id: resolved.category.id,
      template_id: resolved.template.id,
      recipient_name: resolved.recipient.full_name,
      category_name: resolved.category.name,
      template_name: resolved.template.name,
      file_path: versionPath,
      file_size: result.blob.size,
      revision: existing.revision + 1,
      generated_at: new Date().toISOString(),
      error_message: null,
    })
    .eq('id', existing.id)
    .eq('status', 'generated')
    .eq('updated_at', existing.updated_at)
    .select('id')
    .maybeSingle()

  if (error || !data) {
    throw new Error(
      'Replacement completion could not be confirmed. ' +
      'Refresh the certificate record before retrying.'
    )
  }
}
