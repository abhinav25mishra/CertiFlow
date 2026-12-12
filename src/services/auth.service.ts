import { supabase } from '../lib/supabase'
import {
  clearWorkspaceSession,
} from '../utils/session-storage'

export async function verifyAdminAccess(): Promise<boolean> {
  const { data, error } = await supabase.rpc('is_admin')

  if (error) {
    throw new Error('Unable to verify administrator access.')
  }

  return data === true
}

export async function signInAdmin(
  email: string,
  password: string
) {
  const { data, error } =
    await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })

  if (error || !data.user) {
    throw new Error('Invalid email or password.')
  }

  try {
    const authorized = await verifyAdminAccess()

    if (!authorized) {
      throw new Error('Administrator access required.')
    }

    return data
  } catch (error) {
    await supabase.auth.signOut({ scope: 'local' })
    throw error
  }
}

export async function signOutAdmin(): Promise<void> {
  clearWorkspaceSession()

  const { error } = await supabase.auth.signOut()

  if (error) {
    throw new Error('Unable to sign out. Please try again.')
  }
}

export async function getAdminSession() {
  const { data, error } = await supabase.auth.getSession()

  if (error || !data.session) {
    return null
  }

  try {
    const authorized = await verifyAdminAccess()

    if (!authorized) {
      await supabase.auth.signOut({ scope: 'local' })
      return null
    }

    return data.session
  } catch {
    return null
  }
}
