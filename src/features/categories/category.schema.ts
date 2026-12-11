import { z } from 'zod'

export const categorySchema = z.object({
  event_id: z.uuid(),

  name: z.string()
    .trim()
    .min(1, 'Category name is required')
    .max(100, 'Category name is too long'),

  description: z.string()
    .trim()
    .max(1000, 'Description is too long'),

  color: z.string()
    .regex(
      /^#[0-9a-fA-F]{6}$/,
      'Invalid category colour'
    ),
})
