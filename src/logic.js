import { MOVE_HARD, DESC } from './data.js'

// Scoring: only the FIRST answer at each decision point counts (R = 9 means unanswered).
// 0 = strong (A), 1 = could be stronger (B), 2 = try a different way (C).
export const LETTER_TO_R = { A: 0, B: 1, C: 2 }
export const TAGS = ['Strong', 'Could be stronger', 'Try a different way']

export function summarise(R, Ref) {
  let strong = 0
  let weak = 0
  let worst = -1
  const tags = []
  const descs = []
  R.forEach((r, i) => {
    if (r === 0) { strong++; tags.push(TAGS[0]); descs.push(DESC.A[i]) }
    else if (r === 1) { tags.push(TAGS[1]); descs.push(DESC.B[i]) }
    else if (r === 2) { tags.push(TAGS[2]); descs.push(DESC.C[i]) }
    else { tags.push('Not answered'); descs.push('—') }
    // weakest = highest r (C beats B); the earliest decision wins ties
    if ((r === 1 || r === 2) && r > worst) { worst = r; weak = i + 1 }
  })
  const hard = MOVE_HARD.filter((_, i) => Ref[i])
  let refLine
  if (hard.length === 0) refLine = "At the start, you didn't pick a moment that felt hard."
  else if (hard.length === 1) refLine = `At the start, you said ${hard[0]} was hard.`
  else refLine = `At the start, you said ${hard.slice(0, -1).join(', ')} and ${hard[hard.length - 1]} were hard.`
  const outcome = strong >= 4 ? 'clear' : strong >= 2 ? 'mixed' : 'rough'
  const pickNote = weak > 0 ? 'Highlighted: needs most practice' : 'All strong. Pick any move.'
  return { R, strong, weak, tags, descs, refLine, outcome, pickNote }
}

export const clamp = (v) => Math.max(0, Math.min(100, v))

// Minimal WebVTT parser (skips NOTE blocks)
export function parseVtt(text) {
  const cues = []
  const blocks = text.replace(/\r/g, '').split(/\n\n+/)
  for (const b of blocks) {
    const lines = b.split('\n').filter(Boolean)
    const ti = lines.findIndex((l) => l.includes('-->'))
    if (ti < 0) continue
    const [a, z] = lines[ti].split('-->').map((s) => toSec(s.trim().split(' ')[0]))
    const body = lines.slice(ti + 1).join(' ').trim()
    if (body) cues.push({ start: a, end: z, text: body })
  }
  return cues
}
function toSec(t) {
  const p = t.split(':').map(Number)
  return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + p[1]
}
