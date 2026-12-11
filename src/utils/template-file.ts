import { PDFDocument } from 'pdf-lib'
import { templateFileSchema } from '../features/templates/template.schema'

import type {
  TemplateFileType,
} from '../types/template'

export interface TemplateFileDetails {
  width: number
  height: number
  type: TemplateFileType
  extension: string
}

function validateDimensions(
  width: number,
  height: number
) {
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  ) {
    throw new Error('Invalid template dimensions.')
  }

  if (
    width > 8192 ||
    height > 8192 ||
    width * height > 25000000
  ) {
    throw new Error(
      'Template dimensions are too large.'
    )
  }
}

export async function inspectTemplateFile(
  file: File
): Promise<TemplateFileDetails> {
  const validation = templateFileSchema.safeParse({
    name: file.name,
    type: file.type,
    size: file.size,
  })

  if (!validation.success) {
    throw new Error(
      validation.error.issues[0]?.message ??
      'Invalid template file.'
    )
  }

  const type = validation.data.type
  const bytes = new Uint8Array(await file.arrayBuffer())

  if (type === 'application/pdf') {
    if (
      new TextDecoder().decode(bytes.slice(0, 5)) !== '%PDF-'
    ) {
      throw new Error('Invalid PDF file.')
    }

    const pdf = await PDFDocument.load(bytes)

    if (pdf.getPageCount() !== 1) {
      throw new Error(
        'Certificate PDF templates must contain exactly one page.'
      )
    }

    const page = pdf.getPage(0)

    const rotation = page.getRotation().angle

    if (rotation % 360 !== 0) {
      throw new Error(
        'Please export the PDF without page rotation.'
      )
    }

    const { width, height } = page.getSize()

    validateDimensions(width, height)

    return {
      width,
      height,
      type,
      extension: 'pdf',
    }
  }

  if (type === 'image/png') {
    const signature = [
      137, 80, 78, 71, 13, 10, 26, 10
    ]

    if (!signature.every((value, index) => bytes[index] === value)) {
      throw new Error('Invalid PNG image.')
    }
  }

  if (type === 'image/jpeg') {
    if (
      bytes[0] !== 255 ||
      bytes[1] !== 216 ||
      bytes[2] !== 255
    ) {
      throw new Error('Invalid JPEG image.')
    }
  }

  const image = await createImageBitmap(file)

  try {
    validateDimensions(
      image.width,
      image.height
    )

    return {
      width: image.width,
      height: image.height,
      type,
      extension: type === 'image/png'
        ? 'png'
        : 'jpg',
    }
  } finally {
    image.close()
  }
}
