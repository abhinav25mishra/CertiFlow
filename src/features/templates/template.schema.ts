import { z } from 'zod'
import {
  TEMPLATE_FONTS,
  TEMPLATE_FILE_TYPES,
} from '../../types/template'

export const MAX_TEMPLATE_FILE_SIZE =
  10 * 1024 * 1024

export const templateInputSchema = z.object({
  name: z.string()
    .trim()
    .min(1, 'Template name is required')
    .max(150, 'Template name is too long'),

  description: z.string()
    .trim()
    .max(2000, 'Description is too long'),
})

export const templateSettingsSchema = z.object({
  name_x: z.number().min(0).max(100),
  name_y: z.number().min(0).max(100),

  font_family: z.enum(TEMPLATE_FONTS),

  font_size: z.number().min(8).max(150),

  font_color: z.string().regex(
    /^#[0-9a-fA-F]{6}$/,
    'Invalid font colour'
  ),

  text_align: z.enum([
    'left',
    'center',
    'right',
  ]),

  max_text_width: z.number().gt(0).max(100),
})

export const templateFileSchema = z.object({
  type: z.enum(TEMPLATE_FILE_TYPES),
  size: z.number()
    .min(1, 'The selected file is empty')
    .max(
      MAX_TEMPLATE_FILE_SIZE,
      'Template must not exceed 10 MB'
    ),
  name: z.string().min(1).max(255),
})
