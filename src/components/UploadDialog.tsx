import { useEffect, useRef, useState } from 'react'
import type { DragEvent } from 'react'
import { CloudUpload, FileCheck2, Layers, ListChecks, MessageSquareText } from 'lucide-react'

import { cx } from '../lib/cx'
import { packOf, savePack, useLibraryActions } from '../lib/library'
import type { Doc } from '../lib/library'
import { navigate } from '../lib/router'
import { useReducedMotion } from '../lib/useReducedMotion'
import { prepareUpload } from '../lib/uploadGuard'
import { packForFile } from '../shared/packs'
import { ACCEPTED, fileKind, validateUpload } from '../shared/validate'
import { Button } from './Button'
import { FileIcon } from './FileIcon'
import { Modal } from './Modal'
import { Notice } from './Notice'
import { ProgressBar } from './Progress'

const SAMPLES = [
  { name: 'Photosynthesis lecture slides.pptx', size: 8_400_000 },
  { name: 'ECON 110 Supply and demand.pdf', size: 3_100_000 },
]

const STEPS = ['Reading pages', 'Finding the key ideas', 'Writing flashcards and a quiz']

type State =
  | { phase: 'idle' }
  | { phase: 'working'; name: string; step: number }
  | { phase: 'error'; message: string }
  | { phase: 'done'; doc: Doc; summarised: boolean }

/**
 * Upload a file (or a sample). The file is read in the browser, a study pack
 * is built from its own text and saved with the document in localStorage.
 * Nothing is sent anywhere.
 */
export function UploadDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [state, setState] = useState<State>({ phase: 'idle' })
  const [drag, setDrag] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const { add } = useLibraryActions()
  const reduce = useReducedMotion()

  useEffect(() => {
    if (open) setState({ phase: 'idle' })
  }, [open])

  async function upload(file: File) {
    const local = validateUpload({ name: file.name, size: file.size })
    if (local) return setState({ phase: 'error', message: local })
    setState({ phase: 'working', name: file.name, step: 0 })
    const tick = reduce ? 80 : 550

    const job = (async () => {
      const res = await prepareUpload(file)
      if (!res.ok) return res
      savePack(res.pack)
      const doc: Doc = { id: crypto.randomUUID(), name: file.name, kind: fileKind(file.name), size: file.size, packId: res.pack.id, addedAt: new Date().toISOString() }
      return { ...res, doc }
    })()

    for (let i = 1; i < STEPS.length; i++) {
      await new Promise((r) => setTimeout(r, tick))
      setState((s) => (s.phase === 'working' ? { ...s, step: i } : s))
    }
    const res = await job
    await new Promise((r) => setTimeout(r, tick))
    if (!res.ok) return setState({ phase: 'error', message: res.error })
    add(res.doc)
    setState({ phase: 'done', doc: res.doc, summarised: res.summarised })
  }

  /** The two examples use the packs that ship with the app. */
  function sample(name: string, size: number) {
    const pack = packForFile(name)
    const doc: Doc = { id: crypto.randomUUID(), name, kind: fileKind(name), size, packId: pack.id, addedAt: new Date().toISOString() }
    add(doc)
    setState({ phase: 'done', doc, summarised: false })
  }

  function onDrop(e: DragEvent) {
    e.preventDefault()
    setDrag(false)
    const f = e.dataTransfer.files?.[0]
    if (f) void upload(f)
  }

  const go = (path: string) => {
    onClose()
    navigate(path)
  }

  return (
    <Modal open={open} onClose={onClose} title={state.phase === 'done' ? 'Your study pack is ready' : 'Upload a file'} description={state.phase === 'done' ? undefined : 'PDF, Word, PowerPoint, images or text. Small files up to 5 MB go in as they are. Larger files up to 25 MB are summarised first.'}>
      {state.phase === 'working' ? (
        <div className="grid gap-5" aria-live="polite">
          <div className="flex items-center gap-3">
            <FileIcon kind="pdf" />
            <p className="truncate text-[15px] font-medium">{state.name}</p>
          </div>
          <ProgressBar label="Analysing file" value={state.step + 1} max={STEPS.length + 1} />
          <ul className="grid gap-2.5 text-[14px]">
            {STEPS.map((s, i) => (
              <li key={s} className={cx('flex items-center gap-2.5', i <= state.step ? 'text-fg' : 'text-faint')}>
                <span className={cx('round size-2 rounded-full', i < state.step ? 'bg-accent' : i === state.step ? 'animate-pulse bg-accent-text' : 'bg-white/15')} />
                {s}
              </li>
            ))}
          </ul>
        </div>
      ) : state.phase === 'done' ? (
        <DonePanel doc={state.doc} summarised={state.summarised} go={go} />
      ) : (
        <div className="grid gap-4">
          <label
            onDragOver={(e) => {
              e.preventDefault()
              setDrag(true)
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={onDrop}
            className={cx(
              'grid cursor-pointer place-items-center gap-3 rounded-[24px] border border-dashed px-6 py-10 text-center transition-colors focus-within:border-accent',
              drag ? 'border-accent bg-accent-soft' : 'border-line-strong bg-white/3 hover:border-accent/50 hover:bg-white/5',
            )}
          >
            <span className="grid size-14 place-items-center rounded-2xl bg-accent-soft text-accent-text">
              <CloudUpload aria-hidden className="size-6" />
            </span>
            <span className="text-[16px] font-medium">Drop a file here, or choose one</span>
            <span className="text-[13.5px] text-muted">Your file is read in this browser. Nothing is uploaded.</span>
            <input
              ref={input}
              type="file"
              className="sr-only"
              accept={ACCEPTED.map((e) => '.' + e).join(',')}
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) void upload(f)
                e.target.value = ''
              }}
            />
          </label>
                      <p className="px-1 text-[13px] text-faint">
              Big file? We read its first pages, make a summary, and keep only that. The full file never leaves your device.
            </p>
            {state.phase === 'error' && <Notice tone="error">{state.message}</Notice>}
          <div>
            <p className="mb-2.5 text-[13px] text-faint">No file handy? Try a sample:</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {SAMPLES.map((s) => (
                <button
                  key={s.name}
                  type="button"
                  onClick={() => sample(s.name, s.size)}
                  className="flex min-h-12 items-center gap-2.5 rounded-2xl border border-line bg-white/4 px-3 py-2 text-left text-[13.5px] text-soft transition-colors hover:border-accent/40 hover:text-fg"
                >
                  <FileIcon kind={s.name.endsWith('.pdf') ? 'pdf' : 'ppt'} size="sm" />
                  <span className="truncate">{s.name}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </Modal>
  )
}

function DonePanel({ doc, summarised, go }: { doc: Doc; summarised: boolean; go: (p: string) => void }) {
  const pack = packOf(doc)
  return (
    <div className="grid gap-5">
      {summarised && <Notice tone="info">This file is large, so Helgurd read the first pages and saved a summary. The full file stayed on your device.</Notice>}
      <div className="flex items-start gap-3 rounded-2xl border border-accent/25 bg-accent-soft p-4">
        <FileCheck2 aria-hidden className="mt-0.5 size-5 shrink-0 text-accent-text" />
        <div className="min-w-0">
          <p className="truncate text-[15px] font-medium">{doc.name}</p>
          <p className="mt-0.5 text-[13.5px] text-muted">
            Read as {pack.subject}: {pack.title}. {pack.cards.length} flashcards and {pack.quiz.length} quiz questions.
          </p>
        </div>
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        <Button variant="accent" icon={<MessageSquareText className="size-4" />} onClick={() => go(`/app/chat?doc=${doc.id}`)}>
          Ask
        </Button>
        <Button variant="glass" icon={<Layers className="size-4" />} onClick={() => go(`/app/flashcards?doc=${doc.id}`)}>
          Flashcards
        </Button>
        <Button variant="glass" icon={<ListChecks className="size-4" />} onClick={() => go(`/app/quiz?doc=${doc.id}`)}>
          Quiz
        </Button>
      </div>
    </div>
  )
}
