import { PDFDocument } from 'pdf-lib'

import { supabase } from '../lib/supabase'

import {
  getCertificate,
  completeCertificate,
  failCertificate,
} from './certificate.service'

import {
  createCertificatePath,
  certificateFileSizeSchema,
} from '../features/certificates/certificate.schema'

import {
  CERTIFICATE_STORAGE_BUCKET,
} from '../types/certificate'

import type {
  GeneratedCertificate,
} from '../types/certificate'

const MIN_RECOVERY_AGE_MS = 10 * 60 * 1000

export interface CertificateRecoveryInspection {
  certificate: GeneratedCertificate
  blob: Blob | null
}

export async function inspectInterruptedCertificate(
  certificateId: string
): Promise<CertificateRecoveryInspection> {
  const certificate = await getCertificate(
    certificateId
  )

  if (certificate.status !== 'generating') {
    throw new Error(
      'This certificate is not awaiting recovery.'
    )
  }

  const age =
    Date.now() -
    new Date(certificate.updated_at).getTime()

  if (age < MIN_RECOVERY_AGE_MS) {
    throw new Error(
      'Wait at least 10 minutes after generation started ' +
      'before attempting recovery. Another operation may still be running.'
    )
  }

  const filename = `${certificate.id}.pdf`

  const { data: files, error: listError } =
    await supabase
      .storage
      .from(CERTIFICATE_STORAGE_BUCKET)
      .list(certificate.event_id, {
        search: filename,
        limit: 100,
      })

  if (listError) {
    throw new Error(
      'Unable to inspect certificate storage. No changes were made.'
    )
  }

  const exists = files.some(
    (file) => file.name === filename
  )

  if (!exists) {
    return {
      certificate,
      blob: null,
    }
  }

  const path = createCertificatePath(
    certificate.event_id,
    certificate.id
  )

  const { data: blob, error } = await supabase
    .storage
    .from(CERTIFICATE_STORAGE_BUCKET)
    .download(path)

  if (error || !blob) {
    throw new Error(
      'Stored certificate could not be retrieved. No changes were made.'
    )
  }

  certificateFileSizeSchema.parse(blob.size)

  const pdf = await PDFDocument.load(
    await blob.arrayBuffer()
  )

  if (pdf.getPageCount() !== 1) {
    throw new Error(
      'Stored file must contain exactly one certificate page.'
    )
  }

  return {
    certificate,
    blob,
  }
}

export async function finalizeInterruptedCertificate(
  inspection: CertificateRecoveryInspection
): Promise<GeneratedCertificate> {
  if (!inspection.blob) {
    throw new Error('No stored certificate was found.')
  }

  return completeCertificate(
    inspection.certificate,
    inspection.blob.size
  )
}

export async function resetInterruptedCertificate(
  certificateId: string
): Promise<void> {
  const inspection =
    await inspectInterruptedCertificate(
      certificateId
    )

  if (inspection.blob) {
    throw new Error(
      'A stored PDF exists. Preview and recover it instead of retrying.'
    )
  }

  await failCertificate(
    inspection.certificate,
    'Interrupted generation recovered. Ready for retry.'
  )
}
