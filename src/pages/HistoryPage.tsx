import {
  useState,
} from 'react'

import {
  FileSpreadsheet,
  Mail,
} from 'lucide-react'

import ImportHistoryPage from './ImportHistoryPage'

import DistributionHistoryPage from './DistributionHistoryPage'

type HistoryView =
  'imports' | 'distribution'

interface Props {
  userId: string
}

export default function HistoryPage({
  userId,
}: Props) {

  const storageKey =
    `certiflow-history-view:${userId}`

  const [view, setView] =
    useState<HistoryView>(() => {

      try {

        return sessionStorage.getItem(
          storageKey
        ) === 'distribution'

          ? 'distribution'

          : 'imports'

      } catch {

        return 'imports'

      }
    })

  function selectView(
    nextView: HistoryView
  ) {

    setView(nextView)

    try {

      sessionStorage.setItem(
        storageKey,
        nextView
      )

    } catch {

      // Navigation remains usable if storage
      // is unavailable.

    }
  }

  const views = [
    {
      id: 'imports' as const,
      label: 'Import History',
      icon: FileSpreadsheet,
    },
    {
      id: 'distribution' as const,
      label: 'Distribution History',
      icon: Mail,
    },
  ]

  return (

    <div className="space-y-6">

      <nav
        aria-label="History sections"
        className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-2"
      >

        {views.map(item => (

          <button
            key={item.id}
            type="button"
            aria-pressed={view === item.id}
            onClick={() => selectView(item.id)}
            className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-medium transition sm:flex-none ${
              view === item.id

                ? 'bg-indigo-600 text-white shadow-sm'

                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >

            <item.icon size={18} />

            {item.label}

          </button>

        ))}

      </nav>

      {view === 'imports' ? (

        <ImportHistoryPage
          userId={userId}
        />

      ) : (

        <DistributionHistoryPage />

      )}

    </div>
  )
}
