import { z } from 'zod'

const noControlCharacters = (value: string) =>
  !/\p{Cc}/u.test(value)

export const settingsInputSchema = z.object({
  organization_name: z.string()
    .trim()
    .min(1, 'Organization name is required.')
    .max(150)
    .refine(noControlCharacters, 'Invalid organization name.'),

  sender_name: z.string()
    .trim()
    .min(1, 'Sender name is required.')
    .max(100)
    .refine(noControlCharacters, 'Invalid sender name.'),

  email_subject: z.string()
    .trim()
    .min(1, 'Email subject is required.')
    .max(200)
    .refine(noControlCharacters, 'Invalid email subject.'),

  email_body: z.string()
    .trim()
    .min(1, 'Email message is required.')
    .max(10000),
})
