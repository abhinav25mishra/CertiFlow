import { useEffect, useState } from 'react'
import {
  X, LoaderCircle, AlertCircle, Eye, Download
} from 'lucide-react'
import { saveAs } from 'file-saver'
import { downloadTemplate } from '../../services/template.service'
import type { CertificateTemplate } from '../../types/template'

interface Props {
  template: CertificateTemplate
  onClose: () => void
}

export default function TemplatePreviewModal({
  template,
  onClose,
}: Props) {
  const [preview, setPreview] = useState<{
    url: string
    blob: Blob
  } | null>(null)

  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    let objectUrl = ''

    async function load() {
      try {
        const blob = await downloadTemplate(template)

        if (cancelled) return

        objectUrl = URL.createObjectURL(blob)

        setPreview({
          url: objectUrl,
          blob,
        })
      } catch {
        if (!cancelled) {
          setError('Unable to load certificate preview.')
        }
      }
    }

    void load()

    return () => {
      cancelled = true

      if (objectUrl) {
        URL.revokeObjectURL(objectUrl)
      }
    }
  }, [template])

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose()
      }
    }

    window.addEventListener('keydown', handleKeyDown)

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [onClose])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-3 backdrop-blur-sm sm:p-6">

      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="preview-title"
        className="flex max-h-[95vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
      >

        <header className="flex items-center justify-between gap-4 border-b border-slate-200 p-5">

          <div className="flex min-w-0 items-center gap-3">

            <div className="rounded-xl bg-indigo-50 p-3 text-indigo-600">
              <Eye size={22} />
            </div>

            <div className="min-w-0">

              <h2
                id="preview-title"
                className="truncate text-lg font-bold"
              >
                {template.name}
              </h2>

              <p className="mt-1 text-xs text-slate-500">
                Certificate Template Preview
              </p>

            </div>
          </div>

          <button
            autoFocus
            aria-label="Close preview"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-500 hover:bg-slate-100"
          >
            <X size={24} />
          </button>

        </header>

        <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto bg-slate-100 p-4">

          {error ? (
            <div role="alert" className="flex flex-col items-center gap-3 py-20 text-red-600">
              <AlertCircle size={38} />
              <p>{error}</p>
            </div>
          ) : !preview ? (
            <div className="flex items-center gap-3 py-20 text-slate-500">
              <LoaderCircle className="animate-spin text-indigo-600" />
              Loading certificate preview...
            </div>
          ) : template.file_type === 'application/pdf' ? (
            <iframe
              title={`${template.name} PDF preview`}
              src={preview.url}
              className="h-[65vh] w-full rounded-lg border border-slate-200"
            />
          ) : (
            <img
              src={preview.url}
              alt={template.name}
              className="max-h-[65vh] max-w-full rounded-lg object-contain shadow-lg"
            />
          )}

        </div>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 p-5">

          <p className="text-xs text-slate-500">
            {Math.round(template.width)} × {Math.round(template.height)}
            {' '}
            {template.file_type === 'application/pdf' ? 'pt' : 'px'}
          </p>

          <div className="flex gap-3">

            <button
              disabled={!preview}
              onClick={() => {
                if (preview) {
                  saveAs(preview.blob, template.original_filename)
                }
              }}
              className="flex items-center gap-2 rounded-xl border border-indigo-200 px-4 py-2.5 text-sm font-medium text-indigo-600 hover:bg-indigo-50 disabled:opacity-50"
            >
              <Download size={17} />
              Download
            </button>

            <button
              onClick={onClose}
              className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
            >
              Close
            </button>

          </div>

        </footer>

      </section>
    </div>
  )
}
