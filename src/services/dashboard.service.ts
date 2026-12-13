import {
  getEvents,
  getEventCount,
} from './event.service'

import {
  getCategoryCount,
} from './category.service'

import {
  getTemplateCount,
  getTemplateAssignmentCount,
} from './template.service'

import {
  getRecipientCount,
} from './recipient.service'

import type {
  CertificateEvent,
} from '../types/event'

import {
  getGeneratedCertificateCount,
} from './certificate.service'

import {
  getLiveAcceptedCount,
  getSimulationCount,
} from './distribution.service'

export interface DashboardStatistics {
  totalEvents: number
  totalRecipients: number
  totalGeneratedCertificates: number
  totalAcceptedEmails: number
  totalSimulations: number
  totalCategories: number
  totalTemplates: number
  assignedCategories: number
  unassignedCategories: number
  assignmentCoverage: number
  recentEvents: CertificateEvent[]
  lastUpdated: string
}

export async function getDashboardStatistics():
  Promise<DashboardStatistics> {

  const [
    totalEvents,
    totalCategories,
    totalTemplates,
    assignedCategories,
    totalRecipients,
    totalGeneratedCertificates,
    totalAcceptedEmails,
    totalSimulations,
    events,
  ] = await Promise.all([
    getEventCount(),
    getCategoryCount(),
    getTemplateCount(),
    getTemplateAssignmentCount(),
    getRecipientCount(),
    getGeneratedCertificateCount(),
    getLiveAcceptedCount(),
    getSimulationCount(),
    getEvents(),
  ])

  const unassignedCategories = Math.max(
    0,
    totalCategories - assignedCategories
  )

  const assignmentCoverage =
    totalCategories > 0
      ? Math.min(
          100,
          Math.round(
            assignedCategories /
            totalCategories * 100
          )
        )
      : 0

  const recentEvents = [...events]
    .sort(
      (a, b) =>
        new Date(b.created_at).getTime() -
        new Date(a.created_at).getTime()
    )
    .slice(0, 5)

  return {
    totalEvents,
    totalRecipients,
    totalGeneratedCertificates,
    totalAcceptedEmails,
    totalSimulations,
    totalCategories,
    totalTemplates,
    assignedCategories,
    unassignedCategories,
    assignmentCoverage,
    recentEvents,
    lastUpdated: new Date().toISOString(),
  }
}
