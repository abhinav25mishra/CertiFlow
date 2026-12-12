import { supabase } from '../lib/supabase'

import {
  recipientInputSchema,
} from '../features/recipients/recipient.schema'

import {
  MAX_IMPORT_ROWS,
} from '../types/recipient'

import type {
  Recipient,
  RecipientInput,
  RecipientImport,
} from '../types/recipient'

import { z } from 'zod'

const PAGE_SIZE = 200

function recipientError(
  code: string | undefined,
  fallback: string
): Error {

  if (code === '23505') {
    return new Error(
      'This recipient already exists in the selected category.'
    )
  }

  if (code === '23503') {
    return new Error(
      'The selected event or category is invalid, or this recipient has associated records.'
    )
  }

  if (code === '42501') {
    return new Error(
      'Administrator access is required.'
    )
  }

  if (code === '23514') {
    return new Error(
      'Recipient information failed database validation.'
    )
  }

  return new Error(fallback)
}

export async function getRecipients(
  eventId: string
): Promise<Recipient[]> {

  const id = z.uuid().parse(eventId)

  const recipients: Recipient[] = []

  let offset = 0

  while (true) {

    const { data, error } = await supabase
      .from('recipients')
      .select('*')
      .eq('event_id', id)
      .order('id', {
        ascending: true,
      })
      .range(
        offset,
        offset + PAGE_SIZE - 1
      )

    if (error) {
      throw recipientError(
        error.code,
        'Unable to retrieve recipients.'
      )
    }

    const page = (data ?? []) as Recipient[]

    recipients.push(...page)

    if (page.length < PAGE_SIZE) {
      break
    }

    offset += page.length
  }

  return recipients
}

export async function getRecipient(
  recipientId: string
): Promise<Recipient> {

  const id = z.uuid().parse(recipientId)

  const { data, error } = await supabase
    .from('recipients')
    .select('*')
    .eq('id', id)
    .single()

  if (error || !data) {
    throw recipientError(
      error?.code,
      'Unable to retrieve recipient.'
    )
  }

  return data as Recipient
}

export async function createRecipient(
  input: RecipientInput
): Promise<Recipient> {

  const validated =
    recipientInputSchema.parse(input)

  const { data, error } = await supabase
    .from('recipients')
    .insert(validated)
    .select('*')
    .single()

  if (error || !data) {
    throw recipientError(
      error?.code,
      'Unable to create recipient.'
    )
  }

  return data as Recipient
}

export async function updateRecipient(
  recipientId: string,
  input: RecipientInput
): Promise<Recipient> {

  const id = z.uuid().parse(recipientId)

  const validated =
    recipientInputSchema.parse(input)

  const { data, error } = await supabase
    .from('recipients')
    .update({
      category_id: validated.category_id,
      full_name: validated.full_name,
      email: validated.email,
    })
    .eq('id', id)
    .eq('event_id', validated.event_id)
    .select('*')
    .single()

  if (error || !data) {
    throw recipientError(
      error?.code,
      'Unable to update recipient.'
    )
  }

  return data as Recipient
}

export async function deleteRecipient(
  recipientId: string
): Promise<void> {

  const id = z.uuid().parse(recipientId)

  const { data, error } = await supabase
    .from('recipients')
    .delete()
    .eq('id', id)
    .select('id')
    .single()

  if (error || !data) {
    throw recipientError(
      error?.code,
      'Unable to delete recipient.'
    )
  }
}

export async function deleteSelectedRecipients(
  eventId: string,
  recipientIds: string[]
): Promise<number> {

  const id = z.uuid().parse(eventId)

  const ids = z.array(z.uuid())
    .min(1)
    .max(MAX_IMPORT_ROWS)
    .parse([...new Set(recipientIds)])

  const { data, error } = await supabase.rpc(
    'delete_selected_recipients',
    {
      p_event_id: id,
      p_recipient_ids: ids,
    }
  )

  if (error) {
    throw recipientError(
      error.code,
      'Unable to delete selected recipients.'
    )
  }

  if (
    typeof data !== 'number' ||
    !Number.isInteger(data) ||
    data < 0 ||
    data > ids.length
  ) {
    throw new Error(
      'Invalid recipient deletion response.'
    )
  }

  return data
}

export async function getRecipientCount(
  eventId?: string
): Promise<number> {

  let query = supabase
    .from('recipients')
    .select('id', {
      count: 'exact',
      head: true,
    })

  if (eventId !== undefined) {
    query = query.eq(
      'event_id',
      z.uuid().parse(eventId)
    )
  }

  const { count, error } = await query

  if (error) {
    throw recipientError(
      error.code,
      'Unable to retrieve recipient count.'
    )
  }

  return count ?? 0
}

export async function getRecipientImports(
  eventId: string
): Promise<RecipientImport[]> {

  const id = z.uuid().parse(eventId)

  const imports: RecipientImport[] = []

  let offset = 0

  while (true) {

    const { data, error } = await supabase
      .from('recipient_imports')
      .select('*')
      .eq('event_id', id)
      .order('created_at', {
        ascending: false,
      })
      .order('id', {
        ascending: true,
      })
      .range(
        offset,
        offset + PAGE_SIZE - 1
      )

    if (error) {
      throw recipientError(
        error.code,
        'Unable to retrieve import history.'
      )
    }

    const page = (data ?? []) as RecipientImport[]

    imports.push(...page)

    if (page.length < PAGE_SIZE) {
      break
    }

    offset += page.length
  }

  return imports
}
