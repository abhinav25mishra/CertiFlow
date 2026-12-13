import {
  useEffect,
  useRef,
} from 'react'

import {
  X,
  Mail,
  Info,
} from 'lucide-react'

import type {
  DistributionHistoryRecord,
} from '../../types/distribution-history'

import {
  formatHistoryTimestamp,
} from '../../features/history/distribution-history'

import {
  DeliveryModeBadge,
  DistributionStatusBadge,
} from './DistributionStatusBadge'

interface Props {
  record: DistributionHistoryRecord
  onClose: () => void
}

export default function DistributionDetailModal({
  record,
  onClose,
}: Props) {

  const dialogRef =
    useRef<HTMLDialogElement>(null)

  useEffect(() => {

    const dialog = dialogRef.current

    if (!dialog) return

    dialog.showModal()

    return () => {
      if (dialog.open) {
        dialog.close()
      }
    }

  }, [])

  const details = [
    {
      label: 'Recipient name',
      value: record.recipient_name,
    },
    {
      label: 'Recipient email',
      value: record.recipient_email,
    },
    {
      label: 'Event',
      value: record.eventName,
    },
    {
      label: 'Certificate revision',
      value: `v${record.certificate_revision}`,
    },
    {
      label: 'Distribution ID',
      value: record.id,
    },
    {
      label: 'Certificate ID',
      value: record.certificate_id,
    },
    {
      label: 'Provider',
      value: record.provider,
    },
    {
      label: 'Provider message ID',
      value: record.provider_message_id ?? '—',
    },
    {
      label: 'Attempts',
      value: String(record.attempt_count),
    },
    {
      label: 'Created at (IST)',
      value: formatHistoryTimestamp(
        record.created_at
      ),
    },
    {
      label: 'Accepted at (IST)',
      value: formatHistoryTimestamp(
        record.accepted_at
      ),
    },
    {
      label: 'Last updated (IST)',
      value: formatHistoryTimestamp(
        record.updated_at
      ),
    },
  ]

  return (

    <dialog
      ref={dialogRef}
      aria-labelledby="distribution-detail-title"
      onCancel={event => {
        event.preventDefault()
        onClose()
      }}
      className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-3xl overflow-y-auto rounded-2xl border-0 bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-950/60"
    >

      <header className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-slate-200 bg-white p-5">

        <div className="flex items-center gap-3">

          <div className="rounded-xl bg-indigo-50 p-3 text-indigo-600">
            <Mail size={22} />
          </div>

          <div>

            <h2
              id="distribution-detail-title"
              className="text-lg font-semibold"
            >
              Distribution details
            </h2>

            <p className="text-sm text-slate-500">
              Historical certificate email record
            </p>

          </div>

        </div>

        <button
          type="button"
          aria-label="Close distribution details"
          onClick={onClose}
          className="rounded-xl p-2 text-slate-500 hover:bg-slate-100"
        >
          <X size={22} />
        </button>

      </header>

      <div className="space-y-5 p-5">

        <div className="flex flex-wrap gap-2">

          <DeliveryModeBadge record={record} />

          <DistributionStatusBadge record={record} />

        </div>

        <dl className="grid gap-4 rounded-xl border border-slate-200 p-4 sm:grid-cols-2">

          {details.map(detail => (

            <div key={detail.label}>

              <dt className="text-xs text-slate-500">
                {detail.label}
              </dt>

              <dd className="mt-1 break-all text-sm font-medium">
                {detail.value}
              </dd>

            </div>

          ))}

        </dl>

        <section className="space-y-3 rounded-xl border border-slate-200 p-4">

          <h3 className="font-semibold">
            Email content
          </h3>

          <div>

            <p className="text-xs text-slate-500">
              Subject
            </p>

            <p className="mt-1 break-words font-medium">
              {record.email_subject}
            </p>

          </div>

          <div className="whitespace-pre-wrap break-words rounded-xl bg-slate-50 p-4 text-sm leading-relaxed">

            {record.email_body}

          </div>

        </section>

        {record.error_message && (

          <section className="rounded-xl border border-red-200 bg-red-50 p-4">

            <h3 className="font-medium text-red-800">
              Recorded error
            </h3>

            <p className="mt-2 whitespace-pre-wrap break-words text-sm text-red-700">

              {record.error_message}

            </p>

          </section>

        )}

        <div className="flex gap-3 rounded-xl bg-indigo-50 p-4 text-sm text-indigo-800">

          <Info size={18} className="shrink-0" />

          <p>

            {record.delivery_mode === 'simulation'

              ? 'This is a simulation record. No actual email was sent.'

              : 'Provider acceptance does not confirm inbox delivery.'}

            {' '}This record is read-only.

          </p>

        </div>

      </div>

      <footer className="flex justify-end border-t border-slate-200 p-5">

        <button
          type="button"
          onClick={onClose}
          className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-700"
        >
          Close
        </button>

      </footer>

    </dialog>
  )
}
