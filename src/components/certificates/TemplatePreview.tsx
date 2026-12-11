import { useEffect, useState } from 'react'
import {
  FileText, LoaderCircle, AlertCircle
} from 'lucide-react'
import { downloadTemplate } from '../../services/template.service'
import type { CertificateTemplate } from '../../types/template'

export default function TemplatePreview({
  template,
}: {
  template: CertificateTemplate
}) {
  const [url, setUrl] = useState('')
  const [error, setError] = useState(false)

  useEffect(() => {
    let cancelled = false
    let objectUrl = ''

    async function loadPreview() {
      try {
        const blob = await downloadTemplate(template)

        if (!cancelled) {
          objectUrl = URL.createObjectURL(blob)
          setUrl(objectUrl)
        }
      } catch {
        if (!cancelled) {
          setError(true)
        }
      }
    }

    void loadPreview()

    return () => {
      cancelled = true

      if (objectUrl) {
        URL.revokeObjectURL(objectUrl)
      }
    }
  }, [template])

  if (error) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 bg-slate-100 p-4 text-slate-500">
        <AlertCircle size={28} />
        <p className="text-xs">Preview unavailable</p>
      </div>
    )
  }

  if (!url) {
    return (
      <div className="flex h-full items-center justify-center bg-slate-100">
        <LoaderCircle
          size={25}
          className="animate-spin text-indigo-500"
        />
      </div>
    )
  }

  if (template.file_type === 'application/pdf') {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 bg-indigo-50 p-4">
        <FileText size={48} className="text-indigo-500" />
        <p className="text-sm font-medium text-indigo-800">
          PDF Certificate
        </p>

        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-lg bg-white px-4 py-2 text-xs font-medium text-indigo-600 shadow-sm"
        >
          Open PDF Preview
        </a>
      </div>
    )
  }

  return (
    <img
      src={url}
      alt={template.name}
      className="h-full w-full object-contain"
    />
  )
}
