import JSZip from 'jszip'
import { saveAs } from 'file-saver'

import {
  downloadCertificate,
} from '../services/certificate.service'

import {
  createCertificateFilename,
} from '../features/certificates/certificate.schema'

import type {
  GeneratedCertificate,
} from '../types/certificate'

export const MAX_ZIP_CERTIFICATES = 100

export const MAX_ZIP_BYTES =
  50 * 1024 * 1024

export async function downloadIndividualPdf(
  certificate: GeneratedCertificate
): Promise<void> {
  const blob = await downloadCertificate(certificate)

  const filename = createCertificateFilename(
    certificate.recipient_name,
    certificate.id
  )

  saveAs(blob, filename)
}

export async function downloadCertificateZip(
  certificates: GeneratedCertificate[],
  onProgress?: (
    processed: number,
    total: number
  ) => void,
  signal?: AbortSignal
): Promise<void> {
  const unique = Array.from(
    new Map(
      certificates.map((certificate) => [
        certificate.id,
        certificate,
      ])
    ).values()
  )

  if (!unique.length) {
    throw new Error('Select at least one certificate.')
  }

  if (unique.length > MAX_ZIP_CERTIFICATES) {
    throw new Error(
      'Download a maximum of 100 certificates per ZIP.'
    )
  }

  if (unique.some(
    (certificate) =>
      certificate.status !== 'generated'
  )) {
    throw new Error(
      'Only generated certificates can be downloaded.'
    )
  }

  const estimatedSize = unique.reduce(
    (total, certificate) =>
      total + (certificate.file_size ?? 0),
    0
  )

  if (estimatedSize > MAX_ZIP_BYTES) {
    throw new Error(
      'Selected PDFs exceed 50 MB. Download smaller groups.'
    )
  }

  const zip = new JSZip()
  let actualSize = 0

  onProgress?.(0, unique.length)

  for (let index = 0; index < unique.length; index++) {
    if (signal?.aborted) {
      throw new Error('ZIP download cancelled.')
    }

    const certificate = unique[index]

    const blob = await downloadCertificate(
      certificate
    )

    actualSize += blob.size

    if (actualSize > MAX_ZIP_BYTES) {
      throw new Error(
        'ZIP size limit exceeded. Select fewer certificates.'
      )
    }

    const filename = createCertificateFilename(
      certificate.recipient_name,
      certificate.id
    )

    zip.file(
      filename,
      await blob.arrayBuffer()
    )

    onProgress?.(index + 1, unique.length)
  }

  if (signal?.aborted) {
    throw new Error('ZIP download cancelled.')
  }

  const archive = await zip.generateAsync({
    type: 'blob',
    compression: 'STORE',
  })

  if (signal?.aborted) {
    throw new Error('ZIP download cancelled.')
  }

  const timestamp = new Date()
    .toISOString()
    .replace(/[:.]/g, '-')

  saveAs(
    archive,
    `CertiFlow_Certificates_${timestamp}.zip`
  )
}
