import { supabase } from '../lib/supabase'
import { categorySchema } from '../features/categories/category.schema'
import { DEFAULT_CATEGORIES } from '../types/category'

import type {
  CertificateCategory,
  CategoryInput,
} from '../types/category'

export async function getCategories(
  eventId: string
): Promise<CertificateCategory[]> {
  const pageSize = 500
  const categories: CertificateCategory[] = []
  let offset = 0

  while (true) {
    const { data, error } = await supabase
      .from('categories')
      .select('*')
      .eq('event_id', eventId)
      .order('name', { ascending: true })
      .order('id', { ascending: true })
      .range(offset, offset + pageSize - 1)

    if (error) {
      throw new Error('Unable to load categories.')
    }

    categories.push(...(data as CertificateCategory[]))

    if (data.length < pageSize) break

    offset += pageSize
  }

  return categories
}

export async function createCategory(
  input: CategoryInput
): Promise<CertificateCategory> {
  const validated = categorySchema.parse(input)

  const { data, error } = await supabase
    .from('categories')
    .insert(validated)
    .select()
    .single()

  if (error?.code === '23505') {
    throw new Error(
      'A category with this name already exists.'
    )
  }

  if (error) {
    throw new Error('Unable to create category.')
  }

  return data as CertificateCategory
}

export async function updateCategory(
  id: string,
  input: CategoryInput
): Promise<CertificateCategory> {
  const validated = categorySchema.parse(input)

  const { data, error } = await supabase
    .from('categories')
    .update({
      name: validated.name,
      description: validated.description,
      color: validated.color,
    })
    .eq('id', id)
    .eq('event_id', validated.event_id)
    .select()
    .single()

  if (error?.code === '23505') {
    throw new Error(
      'A category with this name already exists.'
    )
  }

  if (error) {
    throw new Error('Unable to update category.')
  }

  return data as CertificateCategory
}

export async function deleteCategory(
  id: string,
  eventId: string
): Promise<void> {
  const { data, error } = await supabase
    .from('categories')
    .delete()
    .eq('id', id)
    .eq('event_id', eventId)
    .select('id')
    .single()

  if (error?.code === '23503') {
    throw new Error(
      'This category has associated records and cannot be deleted.'
    )
  }

  if (error || !data) {
    throw new Error('Unable to delete category.')
  }
}

export async function addDefaultCategories(
  eventId: string
): Promise<number> {
  const existing = await getCategories(eventId)

  const existingNames = new Set(
    existing.map(category =>
      category.name.trim().toLowerCase()
    )
  )

  const missing = DEFAULT_CATEGORIES
    .filter(category =>
      !existingNames.has(category.name.toLowerCase())
    )
    .map(category =>
      categorySchema.parse({
        ...category,
        event_id: eventId,
      })
    )

  if (missing.length === 0) {
    return 0
  }

  const { data, error } = await supabase
    .from('categories')
    .insert(missing)
    .select('id')

  if (error?.code === '23505') {
    throw new Error(
      'Categories changed. Refresh and try again.'
    )
  }

  if (error) {
    throw new Error('Unable to add default categories.')
  }

  return data.length
}

export async function getCategoryCount(): Promise<number> {
  const { count, error } = await supabase
    .from('categories')
    .select('id', {
      count: 'exact',
      head: true,
    })

  if (error) {
    throw new Error('Unable to retrieve category count.')
  }

  return count ?? 0
}
