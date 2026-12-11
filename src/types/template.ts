export const TEMPLATE_FILE_TYPES = [
  'image/png',
  'image/jpeg',
  'application/pdf',
] as const

export type TemplateFileType =
  typeof TEMPLATE_FILE_TYPES[number]

export const TEMPLATE_FONTS = [
  'Helvetica',
  'HelveticaBold',
  'HelveticaOblique',
  'TimesRoman',
  'TimesRomanBold',
  'TimesRomanItalic',
  'Courier',
] as const

export type TemplateFont =
  typeof TEMPLATE_FONTS[number]

export type TextAlign = 'left' | 'center' | 'right'

export interface TemplateSettings {
  name_x: number
  name_y: number
  font_family: TemplateFont
  font_size: number
  font_color: string
  text_align: TextAlign
  max_text_width: number
}

export interface CertificateTemplate extends TemplateSettings {
  id: string
  name: string
  description: string
  file_path: string
  original_filename: string
  file_type: TemplateFileType
  file_size: number
  width: number
  height: number
  created_at: string
  updated_at: string
}

export interface TemplateInput {
  name: string
  description: string
}

export interface TemplateAssignment {
  category_id: string
  template_id: string
  assigned_at: string
}

export const DEFAULT_TEMPLATE_SETTINGS: TemplateSettings = {
  name_x: 50,
  name_y: 55,
  font_family: 'TimesRoman',
  font_size: 32,
  font_color: '#172033',
  text_align: 'center',
  max_text_width: 80,
}
