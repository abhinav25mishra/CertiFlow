import {
  PDFDocument,
  StandardFonts,
  rgb,
} from 'pdf-lib'

import {
  templateSettingsSchema,
} from '../features/templates/template.schema'

import type {
  CertificateTemplate,
  TemplateSettings,
} from '../types/template'

export interface CertificateGenerationResult {
  blob: Blob
  width: number
  height: number
  actualFontSize: number
  textWidth: number
}

function hexToRgb(hex: string) {
  const value = hex.replace('#', '')

  return rgb(
    parseInt(value.slice(0, 2), 16) / 255,
    parseInt(value.slice(2, 4), 16) / 255,
    parseInt(value.slice(4, 6), 16) / 255
  )
}

export async function generateCertificate(
  template: CertificateTemplate,
  templateBlob: Blob,
  recipientName: string,
  settings: TemplateSettings = template
): Promise<CertificateGenerationResult> {

  const config = templateSettingsSchema.parse(settings)

  const name = recipientName
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .trim()

  if (!name) {
    throw new Error('Recipient name is required.')
  }

  if (name.length > 200) {
    throw new Error('Recipient name is too long.')
  }

  const bytes = new Uint8Array(
    await templateBlob.arrayBuffer()
  )

  let pdf: PDFDocument

  if (template.file_type === 'application/pdf') {
    pdf = await PDFDocument.load(bytes)

    if (pdf.getPageCount() !== 1) {
      throw new Error(
        'Certificate templates must contain one PDF page.'
      )
    }

    const originalPage = pdf.getPage(0)

    if (originalPage.getRotation().angle % 360 !== 0) {
      throw new Error(
        'Rotated PDF templates are not supported.'
      )
    }
  } else {
    pdf = await PDFDocument.create()

    const image =
      template.file_type === 'image/png'
        ? await pdf.embedPng(bytes)
        : await pdf.embedJpg(bytes)

    const scale = 842 / Math.max(
      image.width,
      image.height
    )

    const width = image.width * scale
    const height = image.height * scale

    const imagePage = pdf.addPage([width, height])

    imagePage.drawImage(image, {
      x: 0,
      y: 0,
      width,
      height,
    })
  }

  const page = pdf.getPage(0)
  const { width, height } = page.getSize()

  const font = await pdf.embedFont(
    StandardFonts[config.font_family]
  )

  try {
    font.encodeText(name)
  } catch {
    throw new Error(
      'This name contains characters unsupported by the selected font.'
    )
  }

  const anchorX = width * config.name_x / 100
  const anchorY = height * (1 - config.name_y / 100)

  const maxConfiguredWidth =
    width * config.max_text_width / 100

  const margin = Math.min(5, width * 0.01)

  let availableWidth: number

  if (config.text_align === 'left') {
    availableWidth = width - margin - anchorX
  } else if (config.text_align === 'right') {
    availableWidth = anchorX - margin
  } else {
    availableWidth = 2 * Math.min(
      anchorX - margin,
      width - margin - anchorX
    )
  }

  const maxWidth = Math.min(
    maxConfiguredWidth,
    availableWidth
  )

  if (maxWidth <= 0) {
    throw new Error(
      'Move the name position further inside the certificate.'
    )
  }

  const measurements =
    font.widthOfTextAtSize(name, config.font_size)

  let actualFontSize = config.font_size

  if (measurements > maxWidth) {
    actualFontSize =
      config.font_size * maxWidth / measurements
  }

  if (actualFontSize < 8) {
    throw new Error(
      'The name cannot fit. Increase the available text width or change its position.'
    )
  }

  const textWidth =
    font.widthOfTextAtSize(name, actualFontSize)

  let x = anchorX

  if (config.text_align === 'center') {
    x -= textWidth / 2
  } else if (config.text_align === 'right') {
    x -= textWidth
  }

  const fullHeight = font.heightAtSize(actualFontSize)

  const ascent = font.heightAtSize(
    actualFontSize,
    { descender: false }
  )

  const descent = fullHeight - ascent

  const y = anchorY - (ascent - descent) / 2

  if (
    x < 0 ||
    x + textWidth > width + 0.01 ||
    y - descent < 0 ||
    y + ascent > height
  ) {
    throw new Error(
      'The recipient name extends beyond the certificate. Adjust its position or font size.'
    )
  }

  page.drawText(name, {
    x,
    y,
    size: actualFontSize,
    font,
    color: hexToRgb(config.font_color),
  })

  pdf.setTitle(`Certificate - ${name}`)
  pdf.setCreator('CertiFlow')
  pdf.setProducer('CertiFlow Certificate Engine')

  const output = await pdf.save()

  const blob = new Blob(
    [Uint8Array.from(output)],
    { type: 'application/pdf' }
  )

  return {
    blob,
    width,
    height,
    actualFontSize,
    textWidth,
  }
}
