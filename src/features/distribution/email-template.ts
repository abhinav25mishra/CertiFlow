import { z } from 'zod'

export interface EmailVariables {
  name: string
  event: string
  category: string
}

export const emailTemplateSchema = z.object({
  subject: z.string()
    .trim()
    .min(1, 'Email subject is required.')
    .max(200, 'Subject cannot exceed 200 characters.')
    .refine(
      value => !/[\r\n]/.test(value),
      'Subject cannot contain line breaks.'
    ),

  body: z.string()
    .trim()
    .min(1, 'Email body is required.')
    .max(10000, 'Email body is too long.'),
})

export function personalizeEmail(
  template: string,
  variables: EmailVariables
): string {
  return template.replace(
    /\{\{(name|event|category)\}\}/g,
    (_match, key: keyof EmailVariables) =>
      variables[key]
  )
}

export function normalizeEmail(
  email: string | null | undefined
): string {
  return (email ?? '').trim().toLowerCase()
}

export function isValidDistributionEmail(
  email: string | null | undefined
): boolean {
  const value = normalizeEmail(email)

  return value.length <= 254 &&
    /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/
      .test(value)
}

export function validatePersonalizedEmail(
  subject: string,
  body: string,
  variables: EmailVariables
) {
  const template = emailTemplateSchema.parse({
    subject,
    body,
  })

  return emailTemplateSchema.parse({
    subject: personalizeEmail(
      template.subject,
      variables
    ),
    body: personalizeEmail(
      template.body,
      variables
    ),
  })
}
