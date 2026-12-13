import {
  useEffect,
  useRef,
} from 'react'

import {
  Mail,
  X,
  AlertCircle,
} from 'lucide-react'

import type {
  DistributionHistoryRecord,
} from '../../types/distribution-history'

import {
  formatHistoryTimestamp,
} from '../../features/history/distribution-history'

import {
  DistributionStatusBadge,
  DeliveryModeBadge,
} from './DistributionStatusBadge'

interface Props {
  record: DistributionHistoryRecord
  onClose: () => void
}

export default function DistributionDetailsModal({
  record,
  onClose,
}: Props) {

  const dialogRef =
    useRef<HTMLDialogElement>(null)

  useEffect(() => {

    const dialog = dialogRef.current

    if (!dialog) return

    const previousFocus =
      document.activeElement

    if (!dialog.open) {
      dialog.showModal()
    }

    return () => {

      if (dialog.open) {
        dialog.close()
      }

      if (
        previousFocus instanceof HTMLElement &&
        previousFocus.isConnected
      ) {
        previousFocus.focus()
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
      value: `Version ${record.certificate_revision}`,
    },
    {
      label: 'Provider',
      value: record.provider,
    },
    {
      label: 'Attempt count',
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
      label: 'Updated at (IST)',
      value: formatHistoryTimestamp(
        record.updated_at
      ),
    },
    {
      label: 'Certificate ID',
      value: record.certificate_id,
    },
    {
      label: 'Distribution ID',
      value: record.id,
    },
    {
      label: 'Provider message ID',
      value: record.provider_message_id ?? '—',
    },
  ]

  return (

    <dialog
      ref={dialogRef}
      aria-labelledby="distribution-details-title"
      onCancel={event => {
        event.preventDefault()
        onClose()
      }}
      className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-3xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl backdrop:bg-slate-950/60"
    >

      <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-200 bg-white p-5">

        <div className="flex items-center gap-3">

          <div className="rounded-xl bg-indigo-50 p-3 text-indigo-600">

            <Mail size={22} />

          </div>

          <div>

            <h2
              id="distribution-details-title"
              className="text-lg font-semibold text-slate-900"
            >
              Distribution details
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              Certificate email distribution record
            </p>

          </div>

        </div>

        <button
          type="button"
          autoFocus
          aria-label="Close distribution details"
          onClick={onClose}
          className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100"
        >

          <X size={21} />

        </button>

      </header>

      <div className="space-y-6 p-5">

        <div className="flex flex-wrap items-center gap-2">

          <DeliveryModeBadge
            record={record}
          />

          <DistributionStatusBadge
            record={record}
          />

        </div>

        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">

          {details.map(item => (

            <div
              key={item.label}
              className="min-w-0 rounded-xl border border-slate-100 bg-slate-50 p-3"
            >

              <dt className="text-xs font-medium text-slate-500">

                {item.label}

              </dt>

              <dd className="mt-1.5 break-words text-sm font-medium text-slate-900">

                {item.value}

              </dd>

            </div>

          ))}

        </dl>

        <section>

          <h3 className="mb-2 font-semibold text-slate-900">

            Email subject

          </h3>

          <div className="break-words rounded-xl border border-slate-200 p-4 text-sm text-slate-700">

            {record.email_subject}

          </div>

        </section>

        <section>

          <h3 className="mb-2 font-semibold text-slate-900">

            Email message

          </h3>

          <div className="max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-700">

            {record.email_body}

          </div>

        </section>

        {record.error_message && (

          <section className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">

            <div className="flex items-center gap-2 font-medium">

              <AlertCircle size={18} />

              Failure information

            </div>

            <p className="mt-2 whitespace-pre-wrap break-words text-sm">

              {record.error_message}

            </p>

          </section>

        )}

        {record.delivery_mode === 'simulation' && (

          <p className="rounded-xl bg-indigo-50 p-4 text-sm text-indigo-700">

            This record represents a simulation.
            No actual email was sent.

          </p>

        )}

        {record.status === 'unknown' && (

          <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800">

            The delivery outcome is uncertain.
            Verify the provider's records before
            considering another attempt.

          </p>

        )}

        {record.status === 'accepted' &&
          record.delivery_mode !== 'simulation' && (

          <p className="rounded-xl bg-blue-50 p-4 text-sm text-blue-700">

            The email provider accepted the request.
            This does not confirm inbox delivery.

          </p>

        )}

      </div>

      <footer className="flex justify-end border-t border-slate-200 p-5">

        <button
          type="button"
          onClick={onClose}
          className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
        >

          Close

        </button>

      </footer>

    </dialog>
  )
}
