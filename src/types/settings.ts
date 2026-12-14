export interface SettingsInput {
  organization_name: string
  sender_name: string
  email_subject: string
  email_body: string
}

export interface ApplicationSettings extends SettingsInput {
  id: number
  updated_at: string
}
