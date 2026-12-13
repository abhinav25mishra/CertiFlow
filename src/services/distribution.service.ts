import { supabase } from '../lib/supabase'

import type {
  CertificateDistribution,
  DistributionConfig,
  DistributionRequest,
  DistributionResult,
} from '../types/distribution'

export async function getDistributionConfig():
  Promise<DistributionConfig> {

  const { data, error } = await supabase.functions.invoke(
    'distribute-certificate',
    {
      body: { action: 'config' },
    }
  )

  if (error || !data) {
    throw new Error(
      'Unable to verify distribution configuration.'
    )
  }

  if (
    !['simulation', 'test', 'live'].includes(data.mode) ||
    typeof data.maxPdfSize !== 'number'
  ) {
    throw new Error(
      'Invalid server distribution configuration.'
    )
  }

  return data as DistributionConfig
}

export async function getDistributions(
  eventId: string
): Promise<CertificateDistribution[]> {

  const records: CertificateDistribution[] = []
  const pageSize = 200

  for (let from = 0; ; from += pageSize) {
    const { data, error } = await supabase
      .from('certificate_distributions')
      .select('*')
      .eq('event_id', eventId)
      .order('created_at', {
        ascending: false,
      })
      .order('id', {
        ascending: false,
      })
      .range(from, from + pageSize - 1)

    if (error) {
      throw new Error(
        'Unable to load distribution history.'
      )
    }

    const batch =
      (data ?? []) as CertificateDistribution[]

    records.push(...batch)

    if (batch.length < pageSize) {
      break
    }
  }

  return records
}

export async function distributeCertificate(
  request: DistributionRequest
): Promise<DistributionResult> {

  const { data, error } = await supabase.functions.invoke(
    'distribute-certificate',
    {
      body: request,
    }
  )

  if (error) {
    let message =
      'Distribution request failed. Check history before retrying.'

    const context = error.context

    if (context instanceof Response) {
      try {
        const response =
          await context.clone().json()

        message =
          response.error ??
          response.message ??
          message

      } catch {
        // Keep the safe fallback message.
      }
    }

    throw new Error(message)
  }

  if (
    !data ||
    !['simulated', 'accepted', 'skipped']
      .includes(data.status) ||
    data.mode !== request.expectedMode ||
    typeof data.distributionId !== 'string'
  ) {
    throw new Error(
      'Unexpected distribution response. Refresh history.'
    )
  }

  return data as DistributionResult
}

export async function getLiveAcceptedCount():
  Promise<number> {

  const { count, error } = await supabase
    .from('certificate_distributions')
    .select('id', {
      count: 'exact',
      head: true,
    })
    .eq('delivery_mode', 'live')
    .eq('status', 'accepted')

  if (error) {
    throw new Error(
      'Unable to retrieve distribution count.'
    )
  }

  return count ?? 0
}

export async function getSimulationCount():
  Promise<number> {

  const { count, error } = await supabase
    .from('certificate_distributions')
    .select('id', {
      count: 'exact',
      head: true,
    })
    .eq('delivery_mode', 'simulation')
    .eq('status', 'accepted')

  if (error) {
    throw new Error(
      'Unable to retrieve simulation count.'
    )
  }

  return count ?? 0
}
