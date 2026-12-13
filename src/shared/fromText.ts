import type { Answer, Card, Pack, Question } from './packs'

/*
  Build a study pack from the text of the file the student chose. No model and
  no server: the rules below read the sentences, keep the ones that carry the
  most of the document's own words, and turn definitions and long words into
  flashcards and multiple-choice questions.
*/

const STOP = new Set(
  `a an the and or but if then than so of in on at to for from by with as is are was were be been being it its
  this that these those which who whom whose what when where why how not no nor can could may might must shall
  should will would do does did have has had we you they he she i our your their his her them us me my there
  here also into about over under more most other such only own same too very just between each few many some
  any all both one two three first second also thus however therefore e.g i.e etc figure table chapter page`
    .split(/\s+/)
    .filter(Boolean),
)

// Words that make a weak question on their own ("What is problem?").
const GENERIC = new Set(
  'problem detail result example reason way thing part point important different same question answer idea number value level step place time year day group section text table'.split(' '),
)

const SUBJECTS: [RegExp, string][] = [
  [/bio|cell|gene|dna|organ|ecolog|plant|photosynth/i, 'Biology'],
  [/chem|molecul|atom|acid|reaction|bond/i, 'Chemistry'],
  [/phys|force|energy|motion|quantum|wave/i, 'Physics'],
  [/math|algebra|calcul|geometr|statistic|probab|equation/i, 'Mathematics'],
  [/econ|market|supply|demand|inflation|trade/i, 'Economics'],
  [/hist|revolution|war|empire|century|treaty/i, 'History'],
  [/law|legal|contract|statute|court|case/i, 'Law'],
  [/psych|behavio|cognit|memory|learning|therapy/i, 'Psychology'],
]

const flat = (s: string) => s.replace(/\s+/g, ' ').trim()
const words = (s: string) => s.toLowerCase().match(/[a-z][a-z'-]+/g) ?? []
const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s)
const short = (s: string, max: number) => (s.length <= max ? s : s.slice(0, max - 1).replace(/[\s,;:]+\S*$/, '') + '…')

/** A stable random number generator, so a file always builds the same pack. */
function seeded(seed: number) {
  let n = seed || 1
  return () => {
    n = (n * 1664525 + 1013904223) % 4294967296
    return n / 4294967296
  }
}

function hash(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

type Line = { text: string; page: number }

function sentences(pages: string[]): Line[] {
  const out: Line[] = []
  const seen = new Set<string>()
  pages.forEach((page, index) => {
    const text = flat(page.replace(/-\s*\n\s*/g, ''))
    for (const raw of text.split(/(?<=[.!?])\s+/)) {
      const s = flat(raw).replace(/^[-–—•*·\d.)\s]+/, '')
      if (s.length < 45 || s.length > 380) continue
      if (words(s).filter((w) => !STOP.has(w)).length < 5) continue
      if (/^(page|figure|table|source|slide)\b/i.test(s)) continue
      // Skip rows of numbers and rows of diagram labels.
      const tokens = s.split(' ')
      if (tokens.filter((t) => /\d/.test(t)).length / tokens.length > 0.15) continue
      if (tokens.length > 8 && tokens.filter((t) => /^[A-Z]/.test(t)).length / tokens.length > 0.45) continue
      const key = s.toLowerCase()
      if (seen.has(key)) continue
      seen.add(key)
      out.push({ text: s, page: index + 1 })
    }
  })
  return out
}

function frequencies(lines: Line[]) {
  const freq = new Map<string, number>()
  for (const line of lines) {
    for (const w of words(line.text)) {
      if (STOP.has(w) || w.length < 4) continue
      freq.set(w, (freq.get(w) ?? 0) + 1)
    }
  }
  return freq
}

function score(line: Line, freq: Map<string, number>) {
  const ws = words(line.text)
  let total = 0
  for (const w of ws) if (!STOP.has(w) && w.length >= 4) total += Math.log(1 + (freq.get(w) ?? 0))
  let s = total / Math.sqrt(Math.max(6, ws.length))
  if (/\b(is|are|means|refers to|defined as|because|consists of|results? in)\b/i.test(line.text)) s += 0.55
  if (/^(this|these|it)\b/i.test(line.text)) s -= 0.2
  return s
}

/** "Photosynthesis is the process that…" → subject and meaning. */
function definition(text: string, freq: Map<string, number>, strict = true) {
  const m = text.match(/^(.{3,90}?)\s(?:is|are|was|were|means|refers to|is called|are called|is defined as)\s(.{15,240})$/i)
  if (!m) return null
  const subject = flat(m[1]).replace(/^(the|a|an)\s+/i, '')
  // Only a short, clean noun phrase makes a good question. "Also, the
  // advantages" or "Starting a tree just" do not.
  if (/[,;:()]/.test(subject)) return null
  if (/^(also|however|therefore|thus|but|and|so|then|this|these|those|it|there|they|we|you|when|while|if|because|since|although|in|on|at|for|as|after|before|once|both|each|here|now)\b/i.test(subject)) return null
  const ws = words(subject)
  if (ws.length === 0 || ws.length > 4) return null
  if (ws.some((w) => w.endsWith('ing'))) return null
  if (/^(just|only|also|still|often|always|very|not|instead|here|there|now|then|first|last|next|same|other|choice)\b/i.test(ws[ws.length - 1])) return null
  if (ws.some((w) => GENERIC.has(w))) return null
  if (/^(every|all|some|many|most|each|another|other|such|no|any|both)\b/i.test(subject)) return null
  // A real term appears more than once in the material. Short notes often use
  // each term once, so the second pass relaxes this rule.
  if (strict && Math.max(...ws.map((w) => freq.get(w) ?? 0)) < 2) return null
  return { subject, meaning: flat(m[2]) }
}

function cloze(text: string, freq: Map<string, number>) {
  const candidates = words(text).filter((w) => !STOP.has(w) && w.length >= 6)
  if (!candidates.length) return null
  const term = candidates.sort((a, b) => (freq.get(b) ?? 0) - (freq.get(a) ?? 0) || b.length - a.length)[0]
  const front = text.replace(new RegExp(`\\b${term}\\b`, 'i'), '____')
  if (front === text) return null
  return { front, term }
}

const cite = (page: number) => `p. ${page}`

/**
 * The pack for one file. Returns null when the text has too little in it to
 * study from, for example a scan of a picture with no text layer.
 */
export function packFromText(source: { name: string; pages: string[] }): Pack | null {
  const lines = sentences(source.pages)
  if (lines.length < 3) return null

  const freq = frequencies(lines)
  const ranked = [...lines].sort((a, b) => score(b, freq) - score(a, freq))

  const base = source.name.replace(/\.[a-z0-9]+$/i, '')
  const filename = flat(base).replace(/[-_]+/g, ' ')
  const subject = SUBJECTS.find(([test]) => test.test(source.name))?.[1] ?? 'Study notes'

  const first = lines[0].text.replace(/\.$/, '')
  const title = words(filename).length >= 2 ? short(cap(filename), 70) : short(cap(first), 70)

  const summaryLines = ranked.slice(0, 2).sort((a, b) => a.page - b.page)
  const summary = summaryLines.map((l) => l.text).join(' ')

  const keyPoints = ranked.slice(0, 4).map((l) => short(l.text, 150))

  const cards: Card[] = []
  const cardPage: number[] = []
  const seenFront = new Set<string>()
  const push = (front: string, back: string, page: number) => {
    const f = flat(front)
    if (seenFront.has(f) || cards.length >= 12) return
    seenFront.add(f)
    cards.push({ id: `c${cards.length + 1}`, front: f, back: short(flat(back), 220) })
    cardPage.push(page)
  }

  const defs: { subject: string; meaning: string; page: number }[] = []
  const seenSubject = new Set<string>()
  for (const strict of [true, false]) {
    if (defs.length >= 8) break
    for (const line of ranked) {
      if (defs.length >= 8) break
      const def = definition(line.text, freq, strict)
      if (!def || seenSubject.has(def.subject.toLowerCase())) continue
      seenSubject.add(def.subject.toLowerCase())
      defs.push({ ...def, page: line.page })
    }
    if (defs.length >= 4) break
  }
  for (const def of defs) push(`What is ${def.subject}?`, def.meaning, def.page)
  for (const line of ranked) {
    if (cards.length >= 10) break
    const c = cloze(line.text, freq)
    if (c) push(`${c.front} — which word is missing?`, c.term, line.page)
  }
  for (const line of ranked) {
    if (cards.length >= 12) break
    const w = words(line.text).filter((x) => !STOP.has(x) && x.length >= 6)[0]
    if (w) push(`What does your material say about “${w}”?`, line.text, line.page)
  }
  if (!cards.length) return null

  const quiz: Question[] = []
  const others = cards.map((c) => short(c.back, 80))
  const rnd = seeded(hash(source.name + summary))
  cards.slice(0, 5).forEach((card, i) => {
    const correct = short(card.back, 80)
    // Keep the wrong answers the same shape as the right one: a sentence next
    // to sentences, a single term next to terms.
    const long = correct.length > 55
    const same = others.filter((o) => o !== correct && (long ? o.length > 45 : o.length <= 45))
    const pool = (same.length >= 3 ? same : others.filter((o) => o !== correct)).sort(() => rnd() - 0.5)
    // Skip near-duplicates, so two options never say almost the same thing.
    const seen = new Set([correct.slice(0, 30).toLowerCase()])
    const wrong: string[] = []
    for (const option of pool) {
      if (wrong.length === 3) break
      const key = option.slice(0, 30).toLowerCase()
      if (seen.has(key)) continue
      seen.add(key)
      wrong.push(option)
    }
    if (wrong.length < 2) return
    const options = [...wrong, correct].sort(() => rnd() - 0.5)
    quiz.push({
      id: `q${i + 1}`,
      prompt: card.front,
      options,
      answer: options.indexOf(correct),
      why: `From ${cite(cardPage[i] ?? 1)} of ${title}: “${short(card.back, 140)}”`,
    })
  })
  if (!quiz.length) return null

  // Every card is also an answer, so the suggestions the tutor offers always
  // have a reply behind them.
  const answers: Answer[] = cards.map((card, i) => {
    const keywords = words(card.front).filter((w) => !STOP.has(w) && w.length >= 3)
    return { keywords: keywords.length ? keywords.slice(0, 5) : words(card.back).slice(0, 3), text: card.back, cite: cite(cardPage[i] ?? 1) }
  })
  if (summaryLines.length) {
    answers.push({
      keywords: ['summary', 'summarise', 'summarize', 'overview', 'tldr', 'explain', 'main point', 'key idea'],
      text: `In short: ${summary}`,
      cite: cite(summaryLines[0].page),
    })
  }

  return {
    id: `text-${hash(source.name + summary)}`,
    subject,
    title,
    pages: source.pages.length || Math.max(1, Math.round(words(source.pages.join(' ')).length / 450)),
    summary,
    keyPoints,
    suggestions: cards.slice(0, 3).map((c) => short(c.front, 70)),
    answers,
    cards,
    quiz,
  }
}
