/*
  Upload guard (the mini script).
  A small file goes straight in. A large file is read up to a page and
  character budget, then only its summary is kept, so the browser never holds
  a big document in storage. File bytes stay on the device in both cases.

  Limits:
    up to SMALL_BYTES (5 MB)  read in full
    up to MAX_BYTES (25 MB)   read the first SUMMARY_PAGES pages, keep a summary
    above MAX_BYTES           refused with a clear message
*/

import type { Pack } from '../shared/packs'
import { packFromText } from '../shared/fromText'
import { SMALL_BYTES, validateUpload } from '../shared/validate'
import { extractText } from './readFile'

/** A large file gives at most this many pages and characters of text. */
export const SUMMARY_PAGES = 20
export const SUMMARY_CHARS = 40_000

export type Upload =
  | { ok: true; pack: Pack; summarised: boolean }
  | { ok: false; error: string }

/** Cut the text to a character budget, page by page. */
function cut(pages: string[], maxChars: number): string[] {
  const out: string[] = []
  let left = maxChars
  for (const page of pages) {
    if (left <= 0) break
    out.push(page.slice(0, left))
    left -= page.length
  }
  return out.length ? out : ['']
}

/**
 * Check one file and return its study pack.
 * Large files are shortened before the pack is built, so the pack covers the
 * main ideas and the stored data stays small.
 */
export async function prepareUpload(file: File): Promise<Upload> {
  const error = validateUpload({ name: file.name, size: file.size })
  if (error) return { ok: false, error }

  const large = file.size > SMALL_BYTES

  const read = await extractText(file, large ? { maxPages: SUMMARY_PAGES, maxChars: SUMMARY_CHARS } : undefined)
  if ('error' in read) return { ok: false, error: read.error }

  const pages = large ? cut(read.pages, SUMMARY_CHARS) : read.pages
  const pack = packFromText({ name: file.name, pages })
  if (!pack) {
    return {
      ok: false,
      error: 'We found too little text in that file to build cards from. Try a PDF, Word or text file with real text in it, not a scan or a photo.',
    }
  }
  // A shortened read still reports the real page count.
  if (read.pageCount) pack.pages = read.pageCount
  return { ok: true, pack, summarised: large }
}
