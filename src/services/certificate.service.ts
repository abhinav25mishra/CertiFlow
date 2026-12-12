import { z } from 'zod'

import { supabase } from '../lib/supabase'

import {
  certificateInputSchema,
  certificateFileSizeSchema,
  createCertificatePath,
} from '../features/certificates/certificate.schema'

import {
  CERTIFICATE_STORAGE_BUCKET,
} from '../types/certificate'

import type {
  CertificateInput,
  GeneratedCertificate,
} from '../types/certificate'

const PAGE_SIZE = 200

export async function getCertificates(
  eventId: string
): Promise<GeneratedCertificate[]> {
  const id = z.uuid().parse(eventId)

  const certificates: GeneratedCertificate[] = []

  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await supabase
      .from('certificates')
      .select('*')
      .eq('event_id', id)
      .order('id', { ascending: true })
      .range(offset, offset + PAGE_SIZE - 1)

    if (error) {
      throw new Error('Unable to load certificates.')
    }

    const records = (data || []) as GeneratedCertificate[]

    certificates.push(...records)

    if (records.length < PAGE_SIZE) {
      break
    }
  }

  return certificates
}

export async function getCertificate(
  id: string
): Promise<GeneratedCertificate> {
  const certificateId = z.uuid().parse(id)

  const { data, error } = await supabase
    .from('certificates')
    .select('*')
    .eq('id', certificateId)
    .single()

  if (error || !data) {
    throw new Error('Certificate record is unavailable.')
  }

  return data as GeneratedCertificate
}

export async function getCertificateByRecipient(
  recipientId: string
): Promise<GeneratedCertificate | null> {
  const id = z.uuid().parse(recipientId)

  const { data, error } = await supabase
    .from('certificates')
    .select('*')
    .eq('recipient_id', id)
    .maybeSingle()

  if (error) {
    throw new Error('Unable to verify existing certificate.')
  }

  return data as GeneratedCertificate | null
}

export async function ensureCertificateRecord(
  input: CertificateInput
): Promise<GeneratedCertificate> {
  const validated = certificateInputSchema.parse(input)

  const existing = await getCertificateByRecipient(
    validated.recipient_id
  )

  if (existing) {
    return existing
  }

  const { data, error } = await supabase
    .from('certificates')
    .insert({
      ...validated,
      status: 'pending',
    })
    .select('*')
    .single()

  if (error?.code === '23505') {
    const record = await getCertificateByRecipient(
      validated.recipient_id
    )

    if (record) return record
  }

  if (error || !data) {
    throw new Error('Unable to create certificate record.')
  }

  return data as GeneratedCertificate
}

export async function claimCertificate(
  certificateId: string,
  input: CertificateInput
): Promise<GeneratedCertificate | null> {
  const id = z.uuid().parse(certificateId)
  const validated = certificateInputSchema.parse(input)

  const { data, error } = await supabase
    .from('certificates')
    .update({
      ...validated,
      status: 'generating',
      file_path: null,
      file_size: null,
      generated_at: null,
      error_message: null,
    })
    .eq('id', id)
    .eq('recipient_id', validated.recipient_id)
    .eq('event_id', validated.event_id)
    .in('status', ['pending', 'failed'])
    .select('*')
    .maybeSingle()

  if (error) {
    throw new Error('Unable to start certificate generation.')
  }

  return data as GeneratedCertificate | null
}

export async function uploadGeneratedCertificate(
  certificate: GeneratedCertificate,
  blob: Blob
): Promise<string> {
  if (certificate.status !== 'generating') {
    throw new Error('Certificate is not being generated.')
  }

  certificateFileSizeSchema.parse(blob.size)

  if (blob.type !== 'application/pdf') {
    throw new Error('Generated certificate must be a PDF.')
  }

  const path = createCertificatePath(
    certificate.event_id,
    certificate.id
  )

  const { error } = await supabase
    .storage
    .from(CERTIFICATE_STORAGE_BUCKET)
    .upload(path, blob, {
      contentType: 'application/pdf',
      cacheControl: '0',
      upsert: false,
    })

  if (error) {
    throw new Error(
      'Certificate upload could not be confirmed. ' +
      'The record requires recovery before retrying.'
    )
  }

  return path
}

export async function completeCertificate(
  certificate: GeneratedCertificate,
  fileSize: number
): Promise<GeneratedCertificate> {
  const size = certificateFileSizeSchema.parse(fileSize)

  const path = createCertificatePath(
    certificate.event_id,
    certificate.id
  )

  const { data, error } = await supabase
    .from('certificates')
    .update({
      status: 'generated',
      file_path: path,
      file_size: size,
      generated_at: new Date().toISOString(),
      error_message: null,
    })
    .eq('id', certificate.id)
    .eq('status', 'generating')
    .eq('updated_at', certificate.updated_at)
    .select('*')
    .single()

  if (error || !data) {
    throw new Error(
      'PDF uploaded, but generation completion could not be confirmed. ' +
      'Check the certificate record before retrying.'
    )
  }

  return data as GeneratedCertificate
}

export async function failCertificate(
  certificate: GeneratedCertificate,
  message: string
): Promise<void> {
  const safeMessage =
    message.trim().slice(0, 2000) ||
    'Certificate generation failed.'

  const { data, error } = await supabase
    .from('certificates')
    .update({
      status: 'failed',
      file_path: null,
      file_size: null,
      generated_at: null,
      error_message: safeMessage,
    })
    .eq('id', certificate.id)
    .eq('status', 'generating')
    .eq('updated_at', certificate.updated_at)
    .select('id')
    .maybeSingle()

  if (error || !data) {
    throw new Error(
      'Unable to record the generation failure. Recovery is required.'
    )
  }
}

export async function downloadCertificate(
  certificate: GeneratedCertificate
): Promise<Blob> {
  if (
    certificate.status !== 'generated' ||
    !certificate.file_path
  ) {
    throw new Error('Certificate is not ready for download.')
  }

  const expectedPath = createCertificatePath(
    certificate.event_id,
    certificate.id
  )

  const versionPrefix =
    `${certificate.event_id}/${certificate.id}/`

  const versionFilename =
    certificate.file_path.startsWith(versionPrefix)
      ? certificate.file_path.slice(versionPrefix.length)
      : ''

  const versionId = versionFilename.endsWith('.pdf')
    ? versionFilename.slice(0, -4)
    : ''

  const validVersionPath =
    z.uuid().safeParse(versionId).success

  if (
    certificate.file_path !== expectedPath &&
    !validVersionPath
  ) {
    throw new Error('Invalid certificate storage path.')
  }

  const { data, error } = await supabase
    .storage
    .from(CERTIFICATE_STORAGE_BUCKET)
    .download(certificate.file_path)

  if (error || !data) {
    throw new Error('Unable to download certificate PDF.')
  }

  certificateFileSizeSchema.parse(data.size)

  if (data.size !== certificate.file_size) {
    throw new Error('Certificate file size does not match the record.')
  }

  return data
}

export async function getGeneratedCertificateCount():
  Promise<number> {
  const { count, error } = await supabase
    .from('certificates')
    .select('id', {
      count: 'exact',
      head: true,
    })
    .eq('status', 'generated')

  if (error) {
    throw new Error('Unable to retrieve certificate count.')
  }

  return count ?? 0
}
