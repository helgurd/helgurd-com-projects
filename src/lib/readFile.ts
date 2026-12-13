/*
  Read the text inside the file the student picked. All of it happens in the
  browser: nothing is uploaded. PDF and Word need a library, so both are
  loaded only when a file of that kind arrives.
*/

export type Extracted = { name: string; pages: string[]; pageCount?: number } | { error: string }

/** Limits for a large file: stop after this many pages, keep this much text. */
export type ReadOptions = { maxPages?: number; maxChars?: number }

const ext = (name: string) => name.split('.').pop()?.toLowerCase() ?? ''

/** Split long text into chunks of about `size` words, to act as pages. */
function chunk(text: string, size = 380) {
  const words = text.split(/\s+/).filter(Boolean)
  if (!words.length) return ['']
  const out: string[] = []
  for (let i = 0; i < words.length; i += size) out.push(words.slice(i, i + size).join(' '))
  return out
}

/** Cut the text to a character budget, page by page. */
function cut(pages: string[], maxChars = Infinity) {
  if (maxChars === Infinity) return pages
  const out: string[] = []
  let left = maxChars
  for (const page of pages) {
    if (left <= 0) break
    out.push(page.slice(0, left))
    left -= page.length
  }
  return out.length ? out : ['']
}

async function readPdf(file: File, name: string, maxPages = Infinity) {
  const pdfjs = await import('pdfjs-dist')
  const { default: PdfWorker } = await import('pdfjs-dist/build/pdf.worker.min.mjs?worker')
  pdfjs.GlobalWorkerOptions.workerPort = new PdfWorker()

  const task = pdfjs.getDocument({ data: await file.arrayBuffer() })
  const doc = await task.promise
  const pageCount = doc.numPages
  const pages: string[] = []
  for (let i = 1; i <= Math.min(pageCount, maxPages); i++) {
    const page = await doc.getPage(i)
    const content = await page.getTextContent()
    const text = content.items.map((item) => ('str' in item ? item.str : '')).join(' ')
    pages.push(text)
  }
  await task.destroy()
  return { name, pages: pages.length ? pages : [''], pageCount }
}

async function readDocx(file: File, name: string) {
  const mammoth = await import('mammoth')
  const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })
  return { name, pages: chunk(result.value) }
}

export async function extractText(file: File, opts: ReadOptions = {}): Promise<Extracted> {
  const name = file.name
  const kind = ext(name)

  try {
    if (kind === 'txt' || kind === 'md' || kind === 'markdown' || kind === 'csv' || kind === 'rtf') {
      const text = await file.text()
      const kept = opts.maxChars ? text.slice(0, opts.maxChars) : text
      return { name, pages: chunk(kept) }
    }
    if (kind === 'pdf') {
      const read = await readPdf(file, name, opts.maxPages)
      return { ...read, pages: cut(read.pages, opts.maxChars) }
    }
    if (kind === 'docx') {
      const read = await readDocx(file, name)
      return { ...read, pages: cut(read.pages, opts.maxChars) }
    }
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
