import { useEffect, useRef, useState } from 'react'

import {
  X, Save, RotateCcw, Download,
  SlidersHorizontal, LoaderCircle,
  AlertCircle, CheckCircle2
} from 'lucide-react'

import { saveAs } from 'file-saver'

import {
  renderPdfPreview,
} from '../../utils/pdf-preview'

import {
  downloadTemplate,
  updateTemplateSettings,
} from '../../services/template.service'

import {
  generateCertificate,
} from '../../utils/certificate-engine'

import {
  DEFAULT_TEMPLATE_SETTINGS,
  TEMPLATE_FONTS,
} from '../../types/template'

import type {
  CertificateTemplate,
  TemplateSettings,
  TemplateFont,
  TextAlign,
} from '../../types/template'

interface Props {
  template: CertificateTemplate
  onClose: () => void
  onSaved: (template: CertificateTemplate) => void
}

const inputClass =
  'w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100'

function extractSettings(
  template: CertificateTemplate
): TemplateSettings {
  return {
    name_x: Number(template.name_x),
    name_y: Number(template.name_y),
    font_family: template.font_family,
    font_size: Number(template.font_size),
    font_color: template.font_color,
    text_align: template.text_align,
    max_text_width: Number(template.max_text_width),
  }
}

export default function TemplateEditor({
  template,
  onClose,
  onSaved,
}: Props) {
  const [settings, setSettings] =
    useState<TemplateSettings>(
      () => extractSettings(template)
    )

  const [sampleName, setSampleName] =
    useState('Abhinav Mishra')

  const [source, setSource] =
    useState<Blob | null>(null)

  const [sourceError, setSourceError] =
    useState('')

  const [previewError, setPreviewError] =
    useState('')

  const [saveError, setSaveError] =
    useState('')

  const [success, setSuccess] = useState('')
  const [saving, setSaving] = useState(false)

  const [revision, setRevision] = useState(0)

  const [preview, setPreview] = useState<{
    blob: Blob
    fontSize: number
    revision: number
  } | null>(null)

  const canvasRef =
    useRef<HTMLCanvasElement>(null)

  const pendingRender =
    useRef<(() => Promise<void>) | null>(null)

  const rendering = useRef(false)

  const mounted = useRef(false)

  useEffect(() => {
    mounted.current = true

    return () => {
      mounted.current = false
      pendingRender.current = null
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    async function loadSource() {
      try {
        const blob = await downloadTemplate(template)

        if (!cancelled) {
          setSource(blob)
        }
      } catch {
        if (!cancelled) {
          setSourceError(
            'Unable to load certificate template.'
          )
        }
      }
    }

    void loadSource()

    return () => {
      cancelled = true
    }
  }, [template])

  useEffect(() => {
    if (!source) return

    pendingRender.current = async () => {
      try {
        const result = await generateCertificate(
          template,
          source,
          sampleName,
          settings
        )

        if (!mounted.current) return

        const renderedCanvas =
          await renderPdfPreview(result.blob)

        if (!mounted.current) return

        const canvas = canvasRef.current

        if (!canvas) return

        const context = canvas.getContext('2d', {
          alpha: false,
        })

        if (!context) {
          throw new Error(
            'Unable to display certificate preview.'
          )
        }

        // Replace the visible frame only after
        // rendering the new certificate completely.
        if (canvas.width !== renderedCanvas.width) {
          canvas.width = renderedCanvas.width
        }

        if (canvas.height !== renderedCanvas.height) {
          canvas.height = renderedCanvas.height
        }

        context.drawImage(renderedCanvas, 0, 0)

        setPreview({
          blob: result.blob,
          fontSize: result.actualFontSize,
          revision,
        })

        setPreviewError('')
      } catch (err) {
        if (!mounted.current) return

        // A newer configuration is already waiting.
        // Avoid showing errors for an obsolete edit.
        if (pendingRender.current) return

        setPreviewError(
          err instanceof Error
            ? err.message
            : 'Unable to generate preview.'
        )
      }
    }

    if (rendering.current) return

    rendering.current = true

    async function processRenderQueue() {
      try {
        while (
          mounted.current &&
          pendingRender.current
        ) {
          const job = pendingRender.current

          pendingRender.current = null

          await job()
        }
      } finally {
        rendering.current = false
      }
    }

    void Promise.resolve().then(
      processRenderQueue
    )

  }, [source, settings, sampleName, template, revision])


  function updateSetting<K extends keyof TemplateSettings>(
    key: K,
    value: TemplateSettings[K]
  ) {
    if (saving) return

    setSettings(previous => ({
      ...previous,
      [key]: value,
    }))

    setRevision(previous => previous + 1)
    setPreviewError('')
    setSaveError('')
    setSuccess('')
  }

  function updateSampleName(name: string) {
    setSampleName(name)
    setRevision(previous => previous + 1)
    setPreviewError('')
    setSuccess('')
  }

  function resetDefaults() {
    setSettings({
      ...DEFAULT_TEMPLATE_SETTINGS,
    })

    setRevision(previous => previous + 1)
    setPreviewError('')
    setSaveError('')
    setSuccess('')
  }

  const previewReady =
    preview !== null &&
    preview.revision === revision &&
    !previewError &&
    !sourceError

  async function handleSave() {
    if (!previewReady || saving) return

    setSaving(true)
    setSuccess('')
    setSaveError('')

    try {
      const updated = await updateTemplateSettings(
        template.id,
        settings
      )

      setSuccess(
        'Certificate configuration saved successfully.'
      )

      onSaved(updated)
    } catch (err) {
      setSaveError(
        err instanceof Error
          ? err.message
          : 'Unable to save configuration.'
      )
    } finally {
      setSaving(false)
    }
  }

  const sliders = [
    {
      key: 'name_x' as const,
      label: 'Horizontal position',
      min: 0,
      max: 100,
      unit: '%',
    },
    {
      key: 'name_y' as const,
      label: 'Vertical position',
      min: 0,
      max: 100,
      unit: '%',
    },
    {
      key: 'font_size' as const,
      label: 'Font size',
      min: 8,
      max: 150,
      unit: 'pt',
    },
    {
      key: 'max_text_width' as const,
      label: 'Maximum text width',
      min: 10,
      max: 100,
      unit: '%',
    },
  ]

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-2 backdrop-blur-sm sm:p-5">

      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="template-editor-title"
        className="flex max-h-[96vh] w-full max-w-[1450px] flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
      >

        <header className="flex items-center justify-between gap-3 border-b border-slate-200 p-5">

          <div className="flex min-w-0 items-center gap-3">
            <div className="rounded-xl bg-indigo-50 p-3 text-indigo-600">
              <SlidersHorizontal size={23} />
            </div>

            <div className="min-w-0">
              <h2 id="template-editor-title" className="text-lg font-bold">
                Certificate Editor
              </h2>

              <p className="truncate text-xs text-slate-500">
                {template.name}
              </p>
            </div>
          </div>

          <button
            aria-label="Close certificate editor"
            disabled={saving}
            onClick={onClose}
            className="rounded-xl p-2 hover:bg-slate-100"
          >
            <X size={23} />
          </button>
        </header>

        <div className="grid min-h-0 flex-1 overflow-y-auto lg:grid-cols-[320px_minmax(0,1fr)]">

          <aside className="space-y-5 border-b border-slate-200 p-5 lg:border-b-0 lg:border-r">

            <div>
              <h3 className="font-semibold">
                Name configuration
              </h3>

              <p className="mt-1 text-xs text-slate-500">
                Customize the recipient name placement.
              </p>
            </div>

            <div>
              <label
                htmlFor="sample-recipient-name"
                className="mb-2 block text-sm font-medium"
              >
                Sample recipient name
              </label>

              <input
                id="sample-recipient-name"
                value={sampleName}
                maxLength={200}
                disabled={saving}
                onChange={e =>
                  updateSampleName(e.target.value)
                }
                className={inputClass}
              />
            </div>

            {sliders.map(item => (
              <div key={item.key}>

                <div className="mb-2 flex items-center justify-between">

                  <label
                    htmlFor={`setting-${item.key}`}
                    className="text-sm font-medium"
                  >
                    {item.label}
                  </label>

                  <span className="rounded-md bg-indigo-50 px-2 py-1 text-xs font-semibold text-indigo-600">
                    {settings[item.key]} {item.unit}
                  </span>

                </div>

                <input
                  id={`setting-${item.key}`}
                  type="range"
                  min={item.min}
                  max={item.max}
                  step={1}
                  value={settings[item.key]}
                  disabled={saving}
                  onChange={e =>
                    updateSetting(
                      item.key,
                      Number(e.target.value)
                    )
                  }
                  className="w-full accent-indigo-600"
                />

              </div>
            ))}

            <div>
              <label
                htmlFor="editor-font"
                className="mb-2 block text-sm font-medium"
              >
                Font family
              </label>

              <select
                id="editor-font"
                value={settings.font_family}
                disabled={saving}
                onChange={e =>
                  updateSetting(
                    'font_family',
                    e.target.value as TemplateFont
                  )
                }
                className={inputClass}
              >
                {TEMPLATE_FONTS.map(font => (
                  <option key={font} value={font}>
                    {font.replace(
                      /([a-z])([A-Z])/g,
                      '$1 $2'
                    )}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="editor-color"
                className="mb-2 block text-sm font-medium"
              >
                Text colour
              </label>

              <div className="flex items-center gap-3">

                <input
                  id="editor-color"
                  type="color"
                  value={settings.font_color}
                  disabled={saving}
                  onChange={e =>
                    updateSetting(
                      'font_color',
                      e.target.value
                    )
                  }
                  className="h-10 w-14 cursor-pointer rounded"
                />

                <span className="text-sm font-mono text-slate-600">
                  {settings.font_color.toUpperCase()}
                </span>

              </div>
            </div>

            <div>
              <p className="mb-2 text-sm font-medium">
                Text alignment
              </p>

              <div className="grid grid-cols-3 gap-2">

                {(['left', 'center', 'right'] as TextAlign[])
                  .map(alignment => (
                    <button
                      key={alignment}
                      disabled={saving}
                      aria-pressed={
                        settings.text_align === alignment
                      }
                      onClick={() =>
                        updateSetting(
                          'text_align',
                          alignment
                        )
                      }
                      className={`rounded-lg border px-3 py-2 text-xs font-medium capitalize ${
                        settings.text_align === alignment
                          ? 'border-indigo-600 bg-indigo-600 text-white'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {alignment}
                    </button>
                  ))}

              </div>
            </div>

            <button
              disabled={saving}
              onClick={resetDefaults}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 py-2.5 text-sm text-slate-600 hover:bg-slate-50"
            >
              <RotateCcw size={16} />
              Reset to Defaults
            </button>

          </aside>

          <main className="flex min-h-[440px] flex-col bg-slate-100 p-4 sm:p-6">

            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-semibold">
                  Live Certificate Preview
                </h3>

                <p className="mt-1 text-xs text-slate-500">
                  Updates automatically as you edit.
                </p>
              </div>

              {previewReady && (
                <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs text-emerald-700">
                  Actual font size: {preview.fontSize.toFixed(1)} pt
                </span>
              )}
            </div>

            <div className="relative flex min-h-[350px] flex-1 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-200/70 p-3 sm:p-5">

              <canvas
                ref={canvasRef}
                role="img"
                aria-label="Personalized certificate preview"
                className={`block h-auto max-h-[70vh] w-auto max-w-full rounded-sm bg-white shadow-xl ${
                  preview ? 'visible' : 'invisible'
                }`}
              />

              {!preview && !sourceError && !previewError && (
                <div
                  role="status"
                  className="absolute inset-0 flex items-center justify-center gap-3 bg-white text-sm text-slate-500"
                >
                  <LoaderCircle
                    className="animate-spin text-indigo-600"
                  />
                  Loading certificate preview...
                </div>
              )}

              {preview && !previewReady && !previewError && !sourceError && (
                <div className="pointer-events-none absolute bottom-3 right-3 flex items-center gap-2 rounded-full bg-slate-900/80 px-3 py-1.5 text-xs text-white shadow">
                  <LoaderCircle
                    size={13}
                    className="animate-spin"
                  />
                  Updating
                </div>
              )}

            </div>

            {(sourceError || previewError) && (
              <div
                role="alert"
                className="mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
              >
                <AlertCircle
                  size={19}
                  className="mt-0.5 shrink-0"
                />

                <div>
                  <p>{sourceError || previewError}</p>

                  {preview && (
                    <p className="mt-1 text-xs">
                      Showing the last valid preview.
                      Correct the configuration to continue.
                    </p>
                  )}
                </div>
              </div>
            )}

            <p className="mt-4 text-xs text-slate-500">
              Position is measured from the left and top
              of the certificate. Long names are automatically
              resized to fit the available space.
            </p>

            {saveError && (
              <div role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                {saveError}
              </div>
            )}

            {success && (
              <div role="status" className="mt-4 flex items-center gap-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
                <CheckCircle2 size={18} />
                {success}
              </div>
            )}

          </main>

        </div>

        <footer className="flex flex-wrap justify-end gap-3 border-t border-slate-200 p-4 sm:p-5">

          <button
            disabled={!previewReady || saving}
            onClick={() => {
              if (previewReady) {
                saveAs(
                  preview.blob,
                  'sample-certificate.pdf'
                )
              }
            }}
            className="flex items-center gap-2 rounded-xl border border-indigo-200 px-4 py-3 text-sm font-medium text-indigo-600 hover:bg-indigo-50 disabled:opacity-50"
          >
            <Download size={17} />
            Download Sample
          </button>

          <button
            onClick={onClose}
            disabled={saving}
            className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-medium"
          >
            Close
          </button>

          <button
            disabled={!previewReady || saving}
            onClick={() => void handleSave()}
            className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            {saving
              ? <LoaderCircle size={17} className="animate-spin" />
              : <Save size={17} />}

            {saving ? 'Saving...' : 'Save Configuration'}
          </button>

        </footer>

      </section>
    </div>
  )
}
