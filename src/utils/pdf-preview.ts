import {
  getDocument,
  GlobalWorkerOptions,
} from 'pdfjs-dist/legacy/build/pdf.mjs'

import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'

GlobalWorkerOptions.workerSrc = workerUrl

export async function renderPdfPreview(
  blob: Blob
): Promise<HTMLCanvasElement> {
  const data = new Uint8Array(
    await blob.arrayBuffer()
  )

  const loadingTask = getDocument({
    data,
    useSystemFonts: true,
  })

  try {
    const document = await loadingTask.promise
    const page = await document.getPage(1)

    const originalViewport = page.getViewport({
      scale: 1,
    })

    const scale = Math.min(
      1600 / originalViewport.width,
      1600 / originalViewport.height
    )

    const viewport = page.getViewport({
      scale,
    })

    const canvas = window.document.createElement(
      'canvas'
    )

    canvas.width = Math.ceil(viewport.width)
    canvas.height = Math.ceil(viewport.height)

    const context = canvas.getContext('2d', {
      alpha: false,
    })

    if (!context) {
      throw new Error(
        'Unable to initialize certificate preview.'
      )
    }

    await page.render({
      canvas,
      canvasContext: context,
      viewport,
    }).promise

    return canvas
  } finally {
    await loadingTask.destroy()
  }
}
