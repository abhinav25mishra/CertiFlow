import { supabase } from '../lib/supabase'

import {
  templateInputSchema,
  templateSettingsSchema,
} from '../features/templates/template.schema'

import { inspectTemplateFile } from '../utils/template-file'

import {
  DEFAULT_TEMPLATE_SETTINGS,
} from '../types/template'

import type {
  CertificateTemplate,
  TemplateInput,
  TemplateSettings,
  TemplateAssignment,
} from '../types/template'

const BUCKET = 'certificate-templates'

export async function getTemplates(): Promise<CertificateTemplate[]> {
  const pageSize = 500
  const templates: CertificateTemplate[] = []
  let offset = 0

  while (true) {
    const { data, error } = await supabase
      .from('certificate_templates')
      .select('*')
      .order('created_at', { ascending: false })
      .order('id', { ascending: true })
      .range(offset, offset + pageSize - 1)

    if (error) {
      throw new Error('Unable to load templates.')
    }

    templates.push(...(data as CertificateTemplate[]))

    if (data.length < pageSize) break

    offset += pageSize
  }

  return templates
}

export async function getTemplate(
  id: string
): Promise<CertificateTemplate> {
  const { data, error } = await supabase
    .from('certificate_templates')
    .select('*')
    .eq('id', id)
    .single()

  if (error) {
    throw new Error(
      'Template not found or access denied.'
    )
  }

  return data as CertificateTemplate
}

export async function createTemplate(
  input: TemplateInput,
  file: File
): Promise<CertificateTemplate> {
  const validated = templateInputSchema.parse(input)

  const details = await inspectTemplateFile(file)

  const id = crypto.randomUUID()

  const filePath =
    `templates/${id}.${details.extension}`

  const { error: uploadError } = await supabase
    .storage
    .from(BUCKET)
    .upload(filePath, file, {
      contentType: details.type,
      cacheControl: '3600',
      upsert: false,
    })

  if (uploadError) {
    throw new Error('Unable to upload template file.')
  }

  const { data, error } = await supabase
    .from('certificate_templates')
    .insert({
      id,
      ...validated,
      file_path: filePath,
      original_filename: file.name,
      file_type: details.type,
      file_size: file.size,
      width: details.width,
      height: details.height,
      ...DEFAULT_TEMPLATE_SETTINGS,
    })
    .select()
    .single()

  if (error || !data) {
    const existing = await supabase
      .from('certificate_templates')
      .select('*')
      .eq('id', id)
      .maybeSingle()

    if (existing.data) {
      return existing.data as CertificateTemplate
    }

    if (!existing.error) {
      const cleanup = await supabase
        .storage
        .from(BUCKET)
        .remove([filePath])

      if (cleanup.error) {
        throw new Error(
          'Template creation failed. Storage cleanup is required.'
        )
      }
    } else {
      throw new Error(
        'Template creation could not be verified. Refresh the library before retrying.'
      )
    }

    throw new Error('Unable to save template details.')
  }

  return data as CertificateTemplate
}

export async function downloadTemplate(
  template: CertificateTemplate
): Promise<Blob> {
  const { data, error } = await supabase
    .storage
    .from(BUCKET)
    .download(template.file_path)

  if (error || !data) {
    throw new Error(
      'Unable to download template file.'
    )
  }

  return data
}

export async function updateTemplateDetails(
  id: string,
  input: TemplateInput
): Promise<CertificateTemplate> {
  const validated = templateInputSchema.parse(input)

  const { data, error } = await supabase
    .from('certificate_templates')
    .update(validated)
    .eq('id', id)
    .select()
    .single()

  if (error) {
    throw new Error('Unable to update template.')
  }

  return data as CertificateTemplate
}

export async function updateTemplateSettings(
  id: string,
  settings: TemplateSettings
): Promise<CertificateTemplate> {
  const validated =
    templateSettingsSchema.parse(settings)

  const { data, error } = await supabase
    .from('certificate_templates')
    .update(validated)
    .eq('id', id)
    .select()
    .single()

  if (error) {
    throw new Error(
      'Unable to save template settings.'
    )
  }

  return data as CertificateTemplate
}

export async function deleteTemplate(
  id: string
): Promise<void> {
  const template = await getTemplate(id)

  const { data, error } = await supabase
    .from('certificate_templates')
    .delete()
    .eq('id', id)
    .select('id')
    .single()

  if (error?.code === '23503') {
    throw new Error(
      'This template is assigned to a category. Remove its assignments first.'
    )
  }

  if (error || !data) {
    throw new Error('Unable to delete template.')
  }

  const { error: storageError } = await supabase
    .storage
    .from(BUCKET)
    .remove([template.file_path])

  if (storageError) {
    throw new Error(
      'Template record removed, but its storage file requires cleanup.'
    )
  }
}

export async function getTemplateAssignments(
  categoryIds: string[]
): Promise<TemplateAssignment[]> {
  if (categoryIds.length === 0) {
    return []
  }

  const assignments: TemplateAssignment[] = []

  for (let index = 0; index < categoryIds.length; index += 100) {
    const batch = categoryIds.slice(index, index + 100)

    const { data, error } = await supabase
      .from('category_templates')
      .select('*')
      .in('category_id', batch)

    if (error) {
      throw new Error(
        'Unable to load template assignments.'
      )
    }

    assignments.push(...(data as TemplateAssignment[]))
  }

  return assignments
}

export async function assignTemplate(
  categoryId: string,
  templateId: string
): Promise<TemplateAssignment> {
  const { data, error } = await supabase
    .from('category_templates')
    .upsert(
      {
        category_id: categoryId,
        template_id: templateId,
        assigned_at: new Date().toISOString(),
      },
      {
        onConflict: 'category_id',
      }
    )
    .select()
    .single()

  if (error) {
    throw new Error(
      'Unable to assign certificate template.'
    )
  }

  return data as TemplateAssignment
}

export async function unassignTemplate(
  categoryId: string
): Promise<void> {
  const { error } = await supabase
    .from('category_templates')
    .delete()
    .eq('category_id', categoryId)

  if (error) {
    throw new Error(
      'Unable to remove template assignment.'
    )
  }
}

export async function getTemplateCount(): Promise<number> {
  const { count, error } = await supabase
    .from('certificate_templates')
    .select('id', {
      count: 'exact',
      head: true,
    })

  if (error) {
    throw new Error(
      'Unable to retrieve template count.'
    )
  }

  return count ?? 0
}

export async function getTemplateAssignmentCount(): Promise<number> {
  const { count, error } = await supabase
    .from('category_templates')
    .select('category_id', {
      count: 'exact',
      head: true,
    })

  if (error) {
    throw new Error(
      'Unable to retrieve template assignment count.'
    )
  }

  return count ?? 0
}
