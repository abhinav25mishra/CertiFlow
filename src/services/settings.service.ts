import { supabase } from '../lib/supabase'

import {
  settingsInputSchema,
} from '../features/settings/settings.schema'

import type {
  ApplicationSettings,
  SettingsInput,
} from '../types/settings'

export async function getSettings():
  Promise<ApplicationSettings> {

  const { data, error } = await supabase
    .from('certiflow_settings')
    .select('*')
    .eq('id', 1)
    .single()

  if (error || !data) {
    throw new Error('Unable to load application settings.')
  }

  return data as ApplicationSettings
}

export async function updateSettings(
  input: SettingsInput
): Promise<ApplicationSettings> {

  const validated = settingsInputSchema.parse(input)

  const { data, error } = await supabase
    .from('certiflow_settings')
    .update(validated)
    .eq('id', 1)
    .select('*')
    .single()

  if (error || !data) {
    throw new Error('Unable to save application settings.')
  }

  return data as ApplicationSettings
}
