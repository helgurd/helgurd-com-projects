/*
  Read the text inside the file the student picked. All of it happens in the
  browser: nothing is uploaded. PDF and Word need a library, so both are
  loaded only when a file of that kind arrives.
*/

export type Extracted = { name: string; pages: string[] } | { error: string }

const ext = (name: string) => name.split('.').pop()?.toLowerCase() ?? ''

/** Split long text into chunks of about `size` words, to act as pages. */
function chunk(text: string, size = 380) {
  const words = text.split(/\s+/).filter(Boolean)
  if (!words.length) return ['']
  const out: string[] = []
  for (let i = 0; i < words.length; i += size) out.push(words.slice(i, i + size).join(' '))
  return out
}

async function readPdf(file: File, name: string): Promise<Extracted> {
  const pdfjs = await import('pdfjs-dist')
  const { default: PdfWorker } = await import('pdfjs-dist/build/pdf.worker.min.mjs?worker')
  pdfjs.GlobalWorkerOptions.workerPort = new PdfWorker()

  const task = pdfjs.getDocument({ data: await file.arrayBuffer() })
  const doc = await task.promise
  const pages: string[] = []
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i)
    const content = await page.getTextContent()
    const text = content.items.map((item) => ('str' in item ? item.str : '')).join(' ')
    pages.push(text)
  }
  await task.destroy()
  return { name, pages: pages.length ? pages : [''] }
}

async function readDocx(file: File, name: string): Promise<Extracted> {
  const mammoth = await import('mammoth')
  const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })
  return { name, pages: chunk(result.value) }
}

export async function extractText(file: File): Promise<Extracted> {
  const name = file.name
  const kind = ext(name)

  try {
    if (kind === 'txt' || kind === 'md' || kind === 'markdown' || kind === 'csv' || kind === 'rtf') {
      return { name, pages: [await file.text()] }
    }
    if (kind === 'pdf') return await readPdf(file, name)
    if (kind === 'docx') return await readDocx(file, name)
    if (kind === 'doc') {
      return { error: 'Older Word files (.doc) cannot be read in the browser. Open the file in Word, save it as .docx or PDF, and upload that.' }
    }
    if (kind === 'ppt' || kind === 'pptx') {
      return { error: 'PowerPoint files are not read yet. Export the slides as a PDF and upload that.' }
    }
    if (kind === 'png' || kind === 'jpg' || kind === 'jpeg') {
      return { error: 'A photo needs a text scanner, so it cannot be read here. Upload the PDF, Word file or text file instead.' }
    }
    return { error: 'Helgurd reads PDF, Word (.docx) and text files.' }
  } catch {
    return { error: 'We could not open that file. It may be damaged or locked with a password.' }
  }
}
